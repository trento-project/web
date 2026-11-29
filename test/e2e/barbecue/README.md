# barbecue scenarios for the e2e tests

[barbecue](https://github.com/trento-project/barbecue) runs the real trento-agent on fake SAP hosts. The Cypress e2e suite uses it in place of photofinish.

This folder holds what barbecue needs from web:

- `scenarios/<base>/scenario.yaml`: the landscapes that a spec loads as a whole fleet. Each file was generated from the payloads in `test/fixtures/scenarios/` with `barbecue import --photofinish`. Do not edit them by hand: import again.
  - `healthy-27-node-SAP-cluster`
  - `hana-scale-up-cost-opt`
  - `hana-scale-up-angi`
  - `multi-tenant`
  - `sap-system-java`
- `scenarios/fleet/scenario.yaml`: the fleet that the e2e stack runs, composed of the bases above with `include:`. It has 27 running hosts (`healthy-27-node-SAP-cluster`) and 10 paused hosts from the four other bases. A test starts the paused hosts with an action, and the next reset pauses them and removes them from web.

  Keep `healthy-27-node-SAP-cluster` first, with no hosts of the fleet's own. barbecue shifts the IP of an included host by the number of hosts before its include, so this order keeps the IPs of the 27 hosts.

## IDs

Agent IDs are the ones of the payloads. Cluster, database and SAP system IDs are computed by web from what the agents send, so they differ from the photofinish ones. The fixtures in `test/e2e/cypress/fixtures` use the IDs of the barbecue fleet. To list them for a scenario or for the fleet (`--templates` is the barbecue template library, needed until barbecue finds it by itself):

    barbecue ids test/e2e/barbecue/scenarios/<base> --templates <barbecue>/templates

## How a spec resets and acts

A spec puts the fleet in a known state with a reset, then changes it with a named action, instead of loading a photofinish scenario. Both wait until web shows the change, and both can be repeated safely.

For a local run, set `BARBECUE_STATE_DIR` to a folder outside the repository. Cypress runs from `test/e2e`, and barbecue would otherwise create `.barbecue` in the current folder.
