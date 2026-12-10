import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";
import { demoAccounts } from "../../network/demo-accounts.mjs";

export default buildModule("Royalty", (m) => {
  const admin = m.getAccount(0);
  const besuUrl = process.env.BESU_URL ?? "http://127.0.0.1:18545";
  const localDemo = !process.env.BESU_DEPLOYER_KEY
    && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(besuUrl).hostname);
  const oracle = localDemo ? m.getParameter("oracle", demoAccounts[1]) : m.getParameter<string>("oracle");
  const royalty = m.contract("RoyaltyDistribution", [admin, oracle]);
  return { royalty };
});
