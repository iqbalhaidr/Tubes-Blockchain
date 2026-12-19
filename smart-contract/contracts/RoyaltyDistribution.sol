// SPDX-License-Identifier: MIT
// Distribusi royalti musik untuk jaringan konsorsium. Saldo bersifat simulasi dan kontrak belum diaudit pihak ketiga.
pragma solidity 0.8.38;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

contract RoyaltyDistribution is AccessControl, EIP712 {
    uint256 public constant BPS_TOTAL = 10_000;
    uint256 public constant MAX_RECIPIENTS = 16;
    uint256 public constant MAX_LINES_PER_BATCH = 240;
    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");

    bytes32 private constant USAGE_LINE_TYPEHASH =
        keccak256("UsageLine(bytes32 workId,uint32 period,uint64 playCount)");
    bytes32 private constant USAGE_BATCH_TYPEHASH = keccak256(
        "UsageBatch(bytes32 batchId,bytes32 dspId,UsageLine[] lines)"
        "UsageLine(bytes32 workId,uint32 period,uint64 playCount)"
    );

    enum Role { NONE, ARTIST, COMPOSER, LABEL, PUBLISHER, DISTRIBUTOR, LMK }
    enum RuleStatus { NONE, PROPOSED, ACTIVE }
    enum ResidualPolicy { CARRY_FORWARD, DESIGNATED_ACCOUNT }

    struct Participant { Role role; uint64 registeredAt; string displayName; string externalId; }
    struct Dsp {
        address signer; uint64 ratePerPlay; uint32 maxPlaysPerLine;
        uint128 deposited; uint128 remaining;
        string name;
    }
    struct Work {
        address registrant; uint32 latestVersion; uint32 maxSettledPeriod;
        string isrc; string iswc; string title;
    }
    struct Share { address account; uint16 bps; }
    struct SplitRule {
        uint32 effectiveFrom; RuleStatus status; ResidualPolicy residualPolicy;
        uint16 approvalCount; address residualAccount;
        uint128 cumGross; uint64 proposedAt; uint64 activatedAt;
        Share[] shares;
    }
    struct UsageLine { bytes32 workId; uint32 period; uint64 playCount; }
    struct UsageBatch { bytes32 batchId; bytes32 dspId; UsageLine[] lines; }
    struct BatchRecord {
        bytes32 dspId; bytes32 digest;
        address oracle; uint64 settledAt; uint32 lineCount;
        uint128 totalGross; uint64 totalPlays;
    }
    struct UsageRecord { uint128 gross; uint64 playCount; uint32 ruleVersion; }

    mapping(address => Participant) public participants;
    mapping(bytes32 => Dsp) public dsps;
    mapping(bytes32 => Work) public works;
    mapping(bytes32 => mapping(uint32 => SplitRule)) private _rules;
    mapping(bytes32 => mapping(uint32 => mapping(address => bool))) public approvals;
    mapping(bytes32 => BatchRecord) public batches;
    mapping(bytes32 => UsageRecord) public usage;
    mapping(address => uint256) public balances;

    event ParticipantRegistered(address indexed account, Role role);
    event DspRegistered(bytes32 indexed dspId, address signer, uint64 ratePerPlay, uint32 maxPlaysPerLine);
    event PoolFunded(bytes32 indexed dspId, uint128 amount, uint128 remaining);
    event WorkCreated(bytes32 indexed workId, address indexed registrant);
    event SplitRuleProposed(bytes32 indexed workId, uint32 indexed version, uint32 effectiveFrom, ResidualPolicy residualPolicy, Share[] shares);
    event SplitRuleApproved(bytes32 indexed workId, uint32 indexed version, address indexed account, uint16 approvalCount);
    event SplitRuleActivated(bytes32 indexed workId, uint32 indexed version, uint32 effectiveFrom);
    event UsageSettled(bytes32 indexed batchId, bytes32 indexed workId, bytes32 indexed dspId, uint32 period, uint64 playCount, uint128 gross, uint32 ruleVersion);
    event RoyaltyCredited(address indexed account, bytes32 indexed workId, bytes32 indexed batchId, uint32 period, uint32 ruleVersion, uint256 amount);
    event BatchSettled(bytes32 indexed batchId, bytes32 indexed dspId, bytes32 digest, uint32 lineCount, uint64 totalPlays, uint128 totalGross);

    error InvalidInput();
    error AlreadyRegistered(address account);
    error NotRegistered(address account);
    error Forbidden();
    error AlreadyExists(bytes32 id);
    error UnknownId(bytes32 id);
    error InvalidShares();
    error RetroactiveRule(uint32 effectiveFrom, uint32 floor);
    error RuleNotProposed(bytes32 workId, uint32 version);
    error AlreadyApproved();
    error InvalidBatch();
    error BatchTooLarge(uint256 lineCount);
    error BadSignature();
    error DuplicateBatch(bytes32 batchId);
    error InvalidLine(uint256 index);
    error ImplausibleCount(uint256 index);
    error DuplicateUsage(bytes32 usageKey);
    error NoActiveRule(bytes32 workId, uint32 period);
    error PoolInsufficient(uint256 required, uint256 remaining);

    constructor(address admin, address oracle) EIP712("RoyaltyDistribution", "1") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ORACLE_ROLE, oracle);
    }

    // ---------- registrasi ----------
    function registerParticipant(address account, Role role, string calldata displayName, string calldata externalId)
        external onlyRole(DEFAULT_ADMIN_ROLE)
    {
        if (account == address(0) || role == Role.NONE) revert InvalidInput();
        Participant storage p = participants[account];
        if (p.role != Role.NONE) revert AlreadyRegistered(account);
        p.role = role;
        p.registeredAt = uint64(block.timestamp);
        p.displayName = displayName;
        p.externalId = externalId;
        emit ParticipantRegistered(account, role);
    }

    function registerDsp(bytes32 dspId, string calldata name, address signer, uint64 ratePerPlay, uint32 maxPlaysPerLine)
        external onlyRole(DEFAULT_ADMIN_ROLE)
    {
        if (dspId == bytes32(0) || signer == address(0) || ratePerPlay == 0 || maxPlaysPerLine == 0) revert InvalidInput();
        Dsp storage d = dsps[dspId];
        if (d.signer != address(0)) revert AlreadyExists(dspId);
        d.signer = signer;
        d.ratePerPlay = ratePerPlay;
        d.maxPlaysPerLine = maxPlaysPerLine;
        d.name = name;
        emit DspRegistered(dspId, signer, ratePerPlay, maxPlaysPerLine);
    }

    function fundPool(bytes32 dspId, uint128 amount) external onlyRole(DEFAULT_ADMIN_ROLE) {
        Dsp storage d = dsps[dspId];
        if (d.signer == address(0)) revert UnknownId(dspId);
        if (amount == 0) revert InvalidInput();
        d.deposited += amount;
        d.remaining += amount;
        emit PoolFunded(dspId, amount, d.remaining);
    }

    function createWork(bytes32 workId, string calldata isrc, string calldata iswc, string calldata title) external {
        Role role = participants[msg.sender].role;
        if (role != Role.LABEL && role != Role.PUBLISHER && role != Role.DISTRIBUTOR) revert Forbidden();
        if (workId == bytes32(0)) revert InvalidInput();
        Work storage w = works[workId];
        if (w.registrant != address(0)) revert AlreadyExists(workId);
        w.registrant = msg.sender;
        w.isrc = isrc;
        w.iswc = iswc;
        w.title = title;
        emit WorkCreated(workId, msg.sender);
    }

    // ---------- aturan bagi hasil ----------
    function proposeSplitRule(
        bytes32 workId, Share[] calldata shares, uint32 effectiveFrom, ResidualPolicy policy, address residualAccount
    ) external returns (uint32 version) {
        Work storage w = works[workId];
        if (w.registrant == address(0)) revert UnknownId(workId);
        if (msg.sender != w.registrant) revert Forbidden();

        _validateRuleInput(shares, policy, residualAccount);

        uint32 latest = w.latestVersion;
        uint32 floor = w.maxSettledPeriod;
        if (latest != 0 && _rules[workId][latest].effectiveFrom > floor) floor = _rules[workId][latest].effectiveFrom;
        if (effectiveFrom <= floor) revert RetroactiveRule(effectiveFrom, floor);

        version = latest + 1;
        w.latestVersion = version;
        SplitRule storage r = _rules[workId][version];
        r.effectiveFrom = effectiveFrom;
        r.status = RuleStatus.PROPOSED;
        r.residualPolicy = policy;
        r.residualAccount = residualAccount;
        r.proposedAt = uint64(block.timestamp);
        for (uint256 i; i < shares.length; ++i) r.shares.push(shares[i]);
        emit SplitRuleProposed(workId, version, effectiveFrom, policy, shares);
    }

    function _validateRuleInput(Share[] calldata shares, ResidualPolicy policy, address residualAccount) private view {
        uint256 n = shares.length;
        if (n == 0 || n > MAX_RECIPIENTS) revert InvalidShares();
        uint256 sum;
        address prev;
        for (uint256 i; i < n; ++i) {
            address a = shares[i].account;
            // Urut naik sekaligus menolak akun ganda dan alamat nol.
            if (a <= prev || shares[i].bps == 0) revert InvalidShares();
            if (participants[a].role == Role.NONE) revert NotRegistered(a);
            sum += shares[i].bps;
            prev = a;
        }
        if (sum != BPS_TOTAL) revert InvalidShares();
        if (policy == ResidualPolicy.DESIGNATED_ACCOUNT) {
            if (participants[residualAccount].role == Role.NONE) revert NotRegistered(residualAccount);
        } else if (residualAccount != address(0)) {
            revert InvalidInput();
        }
    }

    function approveSplitRule(bytes32 workId, uint32 version) external {
        SplitRule storage r = _rules[workId][version];
        if (r.status != RuleStatus.PROPOSED) revert RuleNotProposed(workId, version);
        uint256 n = r.shares.length;
        bool isRecipient;
        for (uint256 i; i < n; ++i) {
            if (r.shares[i].account == msg.sender) { isRecipient = true; break; }
        }
        if (!isRecipient) revert Forbidden();
        if (approvals[workId][version][msg.sender]) revert AlreadyApproved();
        approvals[workId][version][msg.sender] = true;
        uint16 count = ++r.approvalCount;
        emit SplitRuleApproved(workId, version, msg.sender, count);
        if (count == n) {
            uint32 settled = works[workId].maxSettledPeriod;
            if (r.effectiveFrom <= settled) revert RetroactiveRule(r.effectiveFrom, settled);
            r.status = RuleStatus.ACTIVE;
            r.activatedAt = uint64(block.timestamp);
            emit SplitRuleActivated(workId, version, r.effectiveFrom);
        }
    }

    // ---------- settlement ----------
    function submitBatch(UsageBatch calldata batch, bytes calldata signature) external onlyRole(ORACLE_ROLE) {
        uint256 n = batch.lines.length;
        if (n == 0) revert InvalidBatch();
        if (n > MAX_LINES_PER_BATCH) revert BatchTooLarge(n);

        Dsp storage dsp = dsps[batch.dspId];
        bytes32 digest = _verifySignature(batch, signature, dsp.signer);
        _assertNewBatch(batch.batchId);

        uint256 totalGross;
        uint256 totalPlays;
        for (uint256 i; i < n; ++i) {
            totalGross += _settleLine(batch, i, dsp);
            totalPlays += batch.lines[i].playCount;
        }

        uint256 remaining = dsp.remaining;
        if (totalGross > remaining) revert PoolInsufficient(totalGross, remaining);
        dsp.remaining = uint128(remaining - totalGross);

        batches[batch.batchId] = BatchRecord(
            batch.dspId, digest, msg.sender, uint64(block.timestamp), uint32(n), uint128(totalGross), uint64(totalPlays)
        );
        emit BatchSettled(batch.batchId, batch.dspId, digest, uint32(n), uint64(totalPlays), uint128(totalGross));
    }

    function _verifySignature(UsageBatch calldata batch, bytes calldata signature, address signer)
        private view returns (bytes32 digest)
    {
        if (signer == address(0)) revert UnknownId(batch.dspId);
        digest = hashBatch(batch);
        (address recovered, ECDSA.RecoverError err,) = ECDSA.tryRecoverCalldata(digest, signature);
        if (err != ECDSA.RecoverError.NoError || recovered != signer) revert BadSignature();
    }

    function _settleLine(UsageBatch calldata batch, uint256 i, Dsp storage dsp) private returns (uint256 gross) {
        UsageLine calldata line = batch.lines[i];
        uint32 period = line.period;
        uint64 plays = line.playCount;
        if (plays == 0 || period == 0 || period > block.timestamp / 1 hours) revert InvalidLine(i);
        if (plays > dsp.maxPlaysPerLine) revert ImplausibleCount(i);

        bytes32 key = usageKey(line.workId, batch.dspId, period);
        _assertNewUsage(key);

        uint32 version = resolveRule(line.workId, period);
        gross = uint256(plays) * dsp.ratePerPlay; // uint64 x uint64 selalu muat di uint128
        usage[key] = UsageRecord(uint128(gross), plays, version);

        Work storage w = works[line.workId];
        if (period > w.maxSettledPeriod) w.maxSettledPeriod = period;

        _allocate(line.workId, version, gross, batch.batchId, period);
        emit UsageSettled(batch.batchId, line.workId, batch.dspId, period, plays, uint128(gross), version);
    }

    function _allocate(bytes32 workId, uint32 version, uint256 gross, bytes32 batchId, uint32 period) private {
        SplitRule storage r = _rules[workId][version];
        Share[] storage shares = r.shares;
        uint256 n = shares.length;
        uint256 oldC = r.cumGross;
        uint256 newC = oldC + gross;
        r.cumGross = _toUint128(newC);

        if (r.residualPolicy == ResidualPolicy.CARRY_FORWARD) {
            for (uint256 i; i < n; ++i) {
                Share storage s = shares[i];
                uint256 bps = s.bps;
                uint256 amount = (newC * bps) / BPS_TOTAL - (oldC * bps) / BPS_TOTAL;
                _credit(s.account, workId, batchId, period, version, amount);
            }
        } else {
            uint256 paid;
            for (uint256 i; i < n; ++i) {
                Share storage s = shares[i];
                uint256 amount = (gross * s.bps) / BPS_TOTAL;
                paid += amount;
                _credit(s.account, workId, batchId, period, version, amount);
            }
            _credit(r.residualAccount, workId, batchId, period, version, gross - paid);
        }
    }

    function _credit(address account, bytes32 workId, bytes32 batchId, uint32 period, uint32 version, uint256 amount) private {
        if (amount == 0) return;
        balances[account] += amount;
        emit RoyaltyCredited(account, workId, batchId, period, version, amount);
    }

    function _toUint128(uint256 x) private pure returns (uint128) {
        if (x > type(uint128).max) revert PoolInsufficient(x, type(uint128).max);
        return uint128(x);
    }

    // Titik kait varian pembanding tanpa deduplikasi.
    function _assertNewBatch(bytes32 batchId) internal view virtual {
        if (batches[batchId].settledAt != 0) revert DuplicateBatch(batchId);
    }

    function _assertNewUsage(bytes32 key) internal view virtual {
        if (usage[key].ruleVersion != 0) revert DuplicateUsage(key);
    }

    // ---------- baca ----------
    function usageKey(bytes32 workId, bytes32 dspId, uint32 period) public pure returns (bytes32) {
        return keccak256(abi.encode(workId, dspId, period));
    }

    function hashBatch(UsageBatch calldata batch) public view returns (bytes32) {
        uint256 n = batch.lines.length;
        bytes32[] memory lineHashes = new bytes32[](n);
        for (uint256 i; i < n; ++i) {
            UsageLine calldata l = batch.lines[i];
            lineHashes[i] = keccak256(abi.encode(USAGE_LINE_TYPEHASH, l.workId, l.period, l.playCount));
        }
        return _hashTypedDataV4(keccak256(abi.encode(
            USAGE_BATCH_TYPEHASH, batch.batchId, batch.dspId, keccak256(abi.encodePacked(lineHashes))
        )));
    }

    function resolveRule(bytes32 workId, uint32 period) public view returns (uint32) {
        for (uint32 v = works[workId].latestVersion; v > 0; --v) {
            SplitRule storage r = _rules[workId][v];
            if (r.status == RuleStatus.ACTIVE && r.effectiveFrom <= period) return v;
        }
        revert NoActiveRule(workId, period);
    }

    function getSplitRule(bytes32 workId, uint32 version)
        external view
        returns (uint32 effectiveFrom, RuleStatus status, ResidualPolicy policy, address residualAccount, uint16 approvalCount, uint128 cumGross, Share[] memory shares)
    {
        SplitRule storage r = _rules[workId][version];
        return (r.effectiveFrom, r.status, r.residualPolicy, r.residualAccount, r.approvalCount, r.cumGross, r.shares);
    }

    function residualOf(bytes32 workId, uint32 version) external view returns (uint256 residual) {
        SplitRule storage r = _rules[workId][version];
        if (r.residualPolicy != ResidualPolicy.CARRY_FORWARD) return 0;
        uint256 c = r.cumGross;
        residual = c;
        for (uint256 i; i < r.shares.length; ++i) residual -= (c * r.shares[i].bps) / BPS_TOTAL;
    }
}
