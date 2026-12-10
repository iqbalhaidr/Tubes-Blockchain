import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { qbftConfig } from "../scripts/genesis-alloc.mjs";

const image = "hyperledger/besu:26.11.0";
const organizations = ["distributor", "label", "publisher", "lmk"];
const networkDir = fileURLToPath(new URL("../../.besu/", import.meta.url));
const composePath = join(networkDir, "compose.yml");

if (existsSync(composePath)) {
  console.log("Konfigurasi .besu/compose.yml sudah tersedia.");
} else {
  execFileSync("docker", ["info", "--format", "{{.ServerVersion}}"], { stdio: "inherit" });
  mkdirSync(networkDir, { recursive: true });
  const workDir = mkdtempSync(join(networkDir, "validators-"));
  const user = process.getuid ? `${process.getuid()}:${process.getgid()}` : undefined;
  writeFileSync(join(workDir, "qbftConfigFile.json"), JSON.stringify(qbftConfig, null, 2));
  execFileSync("docker", [
    "run", "--rm", ...(user ? ["--user", user] : []),
    // Wrapper image memanggil Besu dua kali saat berjalan sebagai root.
    "--entrypoint", "/opt/besu/bin/besu",
    "--volume", `${workDir}:/work`, "--workdir", "/work", image,
    "operator", "generate-blockchain-config", "--config-file=/work/qbftConfigFile.json",
    "--to=/work/generated", "--private-key-file-name=key",
  ], { stdio: "inherit" });

  const keys = readdirSync(join(workDir, "generated", "keys")).sort();
  if (keys.length !== organizations.length) throw new Error("Besu tidak menghasilkan empat validator");
  const validatorIps = organizations.map((_, index) => `172.28.77.${11 + index}`);
  const enodes = keys.map((key, index) => {
    const publicKey = readFileSync(join(workDir, "generated", "keys", key, "key.pub"), "utf8").trim();
    return `enode://${publicKey.replace(/^0x/, "")}@${validatorIps[index]}:30303`;
  });
  writeFileSync(join(networkDir, "static-nodes.json"), JSON.stringify(enodes, null, 2));
  writeFileSync(join(networkDir, "permissions_config.toml"), `nodes-allowlist=${JSON.stringify(enodes)}\n`);

  const generated = `./${basename(workDir)}/generated`;
  const services = organizations.map((organization, index) => {
    mkdirSync(join(networkDir, `data-${organization}`), { recursive: true });
    return `  ${organization}:
    image: ${image}${user ? `\n    user: "${user}"` : ""}
    environment:
      BESU_OPTS: "-Xmx512m"
    command:
      - --data-path=/data
      - --node-private-key-file=/node/key
      - --genesis-file=/cfg/genesis.json
      - --profile=enterprise
      - --static-nodes-file=/cfg/static-nodes.json
      - --permissions-nodes-config-file-enabled
      - --permissions-nodes-config-file=/cfg/permissions_config.toml
      - --p2p-host=${validatorIps[index]}
      - --p2p-port=30303
      - --rpc-http-enabled
      - --rpc-http-host=0.0.0.0
      - --rpc-http-port=8545
      - --rpc-http-api=ETH,NET,WEB3,QBFT
      - --rpc-http-cors-origins=all
      - --host-allowlist=*
      - --revert-reason-enabled
    ports:
      - "127.0.0.1:${18545 + index}:8545"
    volumes:
      - ${generated}/keys/${keys[index]}:/node:ro
      - ${generated}/genesis.json:/cfg/genesis.json:ro
      - ./static-nodes.json:/cfg/static-nodes.json:ro
      - ./permissions_config.toml:/cfg/permissions_config.toml:ro
      - ./data-${organization}:/data
    networks:
      chain:
        ipv4_address: ${validatorIps[index]}`;
  });

  writeFileSync(composePath, [
    "name: tubes-blockchain-besu",
    "services:",
    ...services,
    "networks:",
    "  chain:",
    "    ipam:",
    "      config:",
    "        - subnet: 172.28.77.0/24",
    "",
  ].join("\n"), { flag: "wx" });
  console.log("Konfigurasi Besu tersedia di .besu/compose.yml.");
}
