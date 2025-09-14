# Determinism Proof

This directory contains cryptographic proofs that this KPack generates
deterministic outputs from its inputs.

## Files

- `proof.json` - Complete determinism proof with input/output hashes
- `environment.json` - Captured build environment for reproducibility
- `verification.log` - Results of determinism verification

## Verification

To verify determinism:
```bash
kgen determinism verify --pack-dir . --proof DETERMINISM/proof.json
```

## Guarantees

- **Byte-identical outputs**: Same inputs → same outputs
- **Hermetic builds**: No external dependencies affect generation
- **Reproducible**: Can be rebuilt from source with identical results
- **Auditable**: All transformations are logged and hashed

## Input Hash: 0000000000000000000000000000000000000000000000000000000000000000
## Output Hash: 0a95608cb063cd06e8377fb229e1fbaebc7aa8e10b1b189d75127f5bdfae19dd
