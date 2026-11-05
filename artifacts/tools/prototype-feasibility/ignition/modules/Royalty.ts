import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("Royalty", (m) => {
  const admin = m.getAccount(0);
  const oracle = m.getAccount(1);
  const royalty = m.contract("RoyaltyDistribution", [admin, oracle]);
  return { royalty };
});
