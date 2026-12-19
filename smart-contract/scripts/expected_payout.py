"""Kalkulator pembagian royalti independen untuk memeriksa hasil evaluate.ts.

Pemakaian: python3 expected_payout.py hasil.json
Hanya membaca dataset dan aturan. Semua perhitungan memakai integer atau Fraction Python.
"""
import json
import sys
from fractions import Fraction

data = json.load(open(sys.argv[1]))
batches = {b["batchId"]: b for b in data["batches"]}
ok = True


def rule_for(work, period):
    candidates = [r for r in data["rules"] if r["work"] == work and r["effectiveFrom"] <= period]
    return max(candidates, key=lambda r: r["version"])


print("skenario,baris,bruto,saldo_total,residu,selisih_saldo,overpayment,versi_benar,deviasi_maks,konservasi")
for run in data["runs"]:
    gross, versions, paid, ideal = {}, {}, [0] * 6, [Fraction(0)] * 6
    for batch_id in run["accepted"]:
        for line in batches[batch_id]["lines"]:
            rule = rule_for(line["workId"], line["period"])
            key, g = (rule["work"], rule["version"]), line["playCount"]
            gross[key] = gross.get(key, 0) + g
            versions[line["workId"], line["period"]] = rule["version"]
            if run["policy"] == "DESIGNATED_ACCOUNT":
                parts = [g * b // 10_000 for b in rule["bps"]]
                for i, part in enumerate(parts):
                    paid[i] += part
                paid[0] += g - sum(parts)
    residual = {}
    for rule in data["rules"]:
        key = (rule["work"], rule["version"])
        total = gross.get(key, 0)
        parts = [total * b // 10_000 for b in rule["bps"]]
        for i, b in enumerate(rule["bps"]):
            ideal[i] += Fraction(total * b, 10_000)
            if run["policy"] == "CARRY_FORWARD":
                paid[i] += parts[i]
        residual["/".join(map(str, key))] = total - sum(parts) if run["policy"] == "CARRY_FORWARD" else 0

    actual = [int(x) for x in run["balances"]]
    kept = sum(int(x) for x in run["residuals"].values())
    right = sum(versions[u["workId"], u["period"]] == u["ruleVersion"] for u in run["usage"])
    difference = sum(abs(a - p) for a, p in zip(actual, paid))
    conserved = sum(actual) + kept == int(run["debited"])
    deviation = max(abs(a - i) for a, i in zip(actual, ideal))
    print(run["name"], len(run["usage"]), sum(gross.values()), sum(actual), kept, difference,
          max(0, int(run["debited"]) - sum(gross.values())), f"{right}/{len(run['usage'])}", f"{float(deviation):.4f}", conserved, sep=",")
    if "tanpa-dedup" not in run["name"]:
        expected_residual = {k: int(v) for k, v in run["residuals"].items()} == residual
        ok &= difference == 0 and conserved and right == len(run["usage"]) and expected_residual
        ok &= int(run["debited"]) == sum(gross.values())
print("HASIL:", "semua skenario cocok" if ok else "ADA KETIDAKCOCOKAN")
sys.exit(not ok)
