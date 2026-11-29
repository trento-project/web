# barbecue scenarios for the e2e tests

[barbecue](https://github.com/trento-project/barbecue) runs the real trento-agent on fake SAP hosts. The Cypress e2e suite uses it in place of photofinish.

This folder holds what barbecue needs from web:

- `scenarios/<base>/scenario.yaml`: the landscapes that a spec loads as a whole fleet. Each file was generated from the payloads in `test/fixtures/scenarios/` with `barbecue import --photofinish`. Do not edit them by hand: import again.
  - `healthy-27-node-SAP-cluster`
  - `hana-scale-up-cost-opt`
  - `hana-scale-up-angi`
  - `multi-tenant`
  - `sap-system-java`
- `scenarios/fleet/scenario.yaml`: the fleet that the e2e stack runs, composed of the bases above. Added with Task B2 (the `include:` key of barbecue).

## IDs

Agent IDs are the ones of the payloads. Cluster, database and SAP system IDs are computed by web from what the agents send, so they differ from the photofinish ones. The fixtures in `test/e2e/cypress/fixtures` use the IDs of the barbecue fleet. To list them for a scenario:

    barbecue ids test/e2e/barbecue/scenarios/<base>

## How a spec resets and acts

A spec puts the fleet in a known state with a reset, then changes it with a named action, instead of loading a photofinish scenario. Both wait until web shows the change, and both can be repeated safely.
