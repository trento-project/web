# barbecue scenarios for the e2e tests

[barbecue](https://github.com/trento-project/barbecue) runs the real trento-agent on fake SAP hosts. The Cypress e2e suite uses it in place of photofinish.

This folder holds what barbecue needs from web:

- `scenarios/<base>/scenario.yaml`: the landscapes that a spec loads as a whole fleet. Each file was generated from the matching payloads in `test/fixtures/scenarios/` (kept for the demo) with `barbecue import --photofinish`. Do not edit them by hand: import again. Photofinish now feeds only the demo and PR environments; the e2e suite uses barbecue.
  - `healthy-27-node-SAP-cluster`
  - `hana-scale-up-cost-opt`
  - `hana-scale-up-angi`
  - `multi-tenant`
  - `sap-system-java`
- `scenarios/fleet/scenario.yaml`: the fleet that the e2e stack runs, composed of the bases above with `include:`. It has 27 running hosts (`healthy-27-node-SAP-cluster`) and 10 paused hosts from the four other bases. A test starts the paused hosts with an action, and the next reset pauses them and removes them from web.

  Keep `healthy-27-node-SAP-cluster` first, with no hosts of the fleet's own. barbecue shifts the IP of an included host by the number of hosts before its include, so this order keeps the IPs of the 27 hosts.

- `actions/<area>.yaml`: the named actions of the specs, one catalog file per spec area, in the library action format of barbecue. See below.

## IDs

Agent IDs are the ones of the payloads. Cluster, database and SAP system IDs are computed by web from what the agents send, so they differ from the photofinish ones. The fixtures in `test/e2e/cypress/fixtures` use the IDs of the barbecue fleet. To list them for a scenario or for the fleet:

    barbecue ids test/e2e/barbecue/scenarios/<base>

## How a spec resets and acts

A spec puts the fleet in a known state with a reset, then changes it with a named action, instead of loading a photofinish scenario. Both wait until web shows the change, and both can be repeated safely.

`cy.fleet.act` passes the folder `actions/` to `barbecue act --catalog`, so a spec can run any action of any catalog file there, and any action of barbecue's built-in library. A name must be unique across all of them, so each area starts the names of its actions with its own prefix:

- `hosts-`: `hosts.yaml`, the host specs.
- `cluster-`: `clusters.yaml`, the cluster specs. The actions that start the paused hosts of a base are named after the base: `hana-scale-up-cost-opt-start`, `hana-scale-up-angi-start`.
- `sap-`: `sap.yaml`, the SAP system and database specs.
- `alerting-`: `alerting.yaml`, the alerting spec.

### Parameter types

`cy.fleet.act` passes each parameter as `--param name=value`, and barbecue types the value:

- `true` and `false` become booleans.
- An integer without a leading zero, a `+` or a `-0` becomes a number, for example `99`.
- Everything else is text, for example `09`, `D02` or `not compliant`.

So `99` reaches a template as the number 99, and `09` as the text `09`. A number that must keep its leading zero, such as an instance number, is passed as a string of two digits, and a template must not calculate with it.

### Version of barbecue

The CI jobs install the barbecue release named by `BARBECUE_VERSION` in `.github/workflows/ci.yaml` and `.github/workflows/e2e-flaky-tests-detection.yaml`. The `.github/actions/start-barbecue-fleet` action downloads the CLI from the [GitHub release](https://github.com/trento-project/barbecue/releases), checks it against the pinned `BARBECUE_SHA256` and runs `barbecue --version`. `barbecue up` then pulls the images of the same version from `ghcr.io/trento-project` (`BARBECUE_IMAGES`; leave `BARBECUE_IMAGES_TAG` unset). The action pulls the two images by the pinned `BARBECUE_CONTROLLER_DIGEST` and `BARBECUE_FAKEHOST_DIGEST` and tags them with the names barbecue expects, so the mutable tags are never resolved. To use a newer release, change `BARBECUE_VERSION` and the three pins in both workflows: the checksum is in the `sha256sums.txt` of the release, the digests are those of the image indexes on `ghcr.io/trento-project`.

### Local runs

A local run needs `BARBECUE_STATE_DIR` when the default state folder is not writable. Even then, set it to a folder outside the repository: Cypress runs from `test/e2e`, and barbecue would otherwise create `.barbecue` in the current folder. The Cypress expose value `barbecue_state_dir` does the same for the CLI that `cy.fleet` starts.
