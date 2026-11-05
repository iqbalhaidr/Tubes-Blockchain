#!/usr/bin/env python3
"""Membuat jaringan uji 4 validator Besu + QBFT di folder tujuan.

Pemakaian: python3 generate.py <folder> <qbftConfigFile.json>
Lalu: cd <folder> && docker compose up -d
Kunci yang dihasilkan hanya untuk uji lokal.
"""
import json
import os
import shutil
import subprocess
import sys

net = os.path.abspath(sys.argv[1])
cfg = os.path.abspath(sys.argv[2])
IMAGE = "hyperledger/besu:26.11.0"
ORGS = ["distributor", "label", "publisher", "lmk"]
IPS = [f"172.28.77.{11 + i}" for i in range(4)]
uid, gid = os.getuid(), os.getgid()

os.makedirs(net, exist_ok=True)
shutil.copy(cfg, f"{net}/qbftConfigFile.json")
shutil.rmtree(f"{net}/networkFiles", ignore_errors=True)
subprocess.run(
    ["docker", "run", "--rm", "--user", f"{uid}:{gid}", "-v", f"{net}:/w", "-w", "/w", IMAGE,
     "operator", "generate-blockchain-config", "--config-file=qbftConfigFile.json",
     "--to=networkFiles", "--private-key-file-name=key"],
    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
)
keys = sorted(os.listdir(f"{net}/networkFiles/keys"))
enodes = []
for i, k in enumerate(keys):
    d = f"{net}/{ORGS[i]}"
    os.makedirs(d, exist_ok=True)
    os.makedirs(f"{net}/data-{ORGS[i]}", exist_ok=True)
    shutil.copy(f"{net}/networkFiles/keys/{k}/key", f"{d}/key")
    shutil.copy(f"{net}/networkFiles/keys/{k}/key.pub", f"{d}/key.pub")
    pub = open(f"{d}/key.pub").read().strip().removeprefix("0x")
    enodes.append(f"enode://{pub}@{IPS[i]}:30303")
shutil.copy(f"{net}/networkFiles/genesis.json", f"{net}/genesis.json")
json.dump(enodes, open(f"{net}/static-nodes.json", "w"), indent=1)
with open(f"{net}/permissions_config.toml", "w") as f:
    f.write("nodes-allowlist=[\n" + ",\n".join(f'  "{e}"' for e in enodes) + "\n]\naccounts-allowlist=[]\n")

services = ""
for i, o in enumerate(ORGS):
    services += f"""  {o}:
    image: {IMAGE}
    container_name: royaltyfeas-{o}
    user: "{uid}:{gid}"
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
      - --p2p-host={IPS[i]}
      - --p2p-port=30303
      - --rpc-http-enabled
      - --rpc-http-host=0.0.0.0
      - --rpc-http-port=8545
      - --rpc-http-api=ETH,NET,WEB3,QBFT,TXPOOL
      - --rpc-http-cors-origins=all
      - --host-allowlist=*
      - --rpc-max-logs-range=0
      - --revert-reason-enabled
    ports:
      - "127.0.0.1:{18545 + i}:8545"
    volumes:
      - ./{o}:/node:ro
      - ./genesis.json:/cfg/genesis.json:ro
      - ./static-nodes.json:/cfg/static-nodes.json:ro
      - ./permissions_config.toml:/cfg/permissions_config.toml:ro
      - ./data-{o}:/data
    networks:
      chain:
        ipv4_address: {IPS[i]}
"""
with open(f"{net}/docker-compose.yml", "w") as f:
    f.write("name: royaltyfeas\nservices:\n" + services +
            "networks:\n  chain:\n    ipam:\n      config:\n        - subnet: 172.28.77.0/24\n")
print("ok:", net)
