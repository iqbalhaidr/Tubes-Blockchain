import { keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
const alloc = {};
for (let i = 0; i < 12; i++) {
  const a = privateKeyToAccount(keccak256(stringToHex(`royalty-feasibility-${i}`))).address;
  alloc[a.toLowerCase().slice(2)] = { balance: "1000000000000000000000000" };
}
const cfg = {
  genesis: {
    config: {
      chainId: 40350, berlinBlock: 0, londonBlock: 0, shanghaiTime: 0, cancunTime: 0, zeroBaseFee: true,
      qbft: { blockperiodseconds: Number(process.env.BLOCK_PERIOD ?? 2), emptyblockperiodseconds: 60, epochlength: 30000, requesttimeoutseconds: 4 },
    },
    nonce: "0x0", timestamp: "0x58ee40ba", gasLimit: "0x5F5E100", difficulty: "0x1",
    mixHash: "0x63746963616c2062797a616e74696e65206661756c7420746f6c6572616e6365",
    coinbase: "0x0000000000000000000000000000000000000000", alloc,
  },
  blockchain: { nodes: { generate: true, count: 4 } },
};
console.log(JSON.stringify(cfg, null, 2));
