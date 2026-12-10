#!/bin/bash
# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later


set -e

readonly ARGS=("$@")

usage() {
    cat <<-EOF
    usage: dump_scenario_from_k8s.sh options

    Dump the current scenario and discarded discovery events from a running trento-server installation on the k8s cluster

    OPTIONS:
        -n, --name                      The name to use for the scenario. Defaults to "current".
        -p, --path                      The path where the scenario should be saved. Defaults to the current directory.
        -d, --discarded-event-number    Then number of discarded events to dump. Default to 100.
        -r, --release-name              The release name of the trento-server chart. Defaults to "trento-server".
        -N, --namespace                 The namespace of the release. Defaults to the namespace of the current kubectl context.
        -h, --help                      Print this help.

    Example:
        dump_scenario_from_k8s.sh --name failover --path /tmp --discarded-event-number 5 --namespace trento
EOF
}

cmdline() {
    local arg=

    for arg; do
        local delim=""
        case "$arg" in
        --name) args="${args}-n " ;;
        --path) args="${args}-p " ;;
        --discarded-event-number) args="${args}-d " ;;
        --release-name) args="${args}-r " ;;
        --namespace) args="${args}-N " ;;
        --help) args="${args}-h " ;;

        # pass through anything else
        *)
            [[ "${arg:0:1}" == "-" ]] || delim="\""
            args="${args}${delim}${arg}${delim} "
            ;;
        esac
    done

    eval set -- "$args"

    while getopts "n:p:d:r:N:h" OPTION; do
        case $OPTION in
        h)
            usage
            exit 0
            ;;
        n)
            readonly NAME=$OPTARG
            ;;
        p)
            readonly EXPORT_PATH=$OPTARG
            ;;
        d)
            readonly DISCARDED_EVENT_NUMBER=$OPTARG
            ;;
        r)
            readonly RELEASE_NAME=$OPTARG
            ;;
        N)
            readonly NAMESPACE=$OPTARG
            ;;
        *)
            usage
            exit 0
            ;;
        esac
    done

    return 0
}

dump-scenario() {
    local name=${NAME:-current}
    local path="${EXPORT_PATH:-$PWD}"
    local discarded_event_number="${DISCARDED_EVENT_NUMBER:-100}"
    local release="${RELEASE_NAME:-trento-server}"
    local kubectl=(kubectl)
    if [[ -n "$NAMESPACE" ]]; then
        kubectl+=(-n "$NAMESPACE")
    fi

    if [[ -d "$path/scenarios/$name" ]]; then
        echo "The scenario $name already exists in $path/scenarios/$name"
        echo "Please choose a different name."
        exit 1
    fi

    # The chart names the deployment <release>-web, or <release> when the name already contains "web"
    local deploy="deploy/$release-web"
    if [[ "$release" == *web* ]]; then
        deploy="deploy/$release"
    fi
    "${kubectl[@]}" get "$deploy" >/dev/null

    # SUSE images install the release from the RPM, upstream images in /app
    local bin
    for bin in /usr/lib/trento/bin/trento /app/bin/trento; do
        if "${kubectl[@]}" exec "$deploy" -- test -x "$bin" 2>/dev/null; then
            break
        fi
        bin=""
    done
    if [[ -z "$bin" ]]; then
        echo "No trento binary found in $deploy"
        exit 1
    fi

    "${kubectl[@]}" exec "$deploy" -- rm -rf /scenarios
    "${kubectl[@]}" exec -ti "$deploy" -- "$bin" eval "Trento.Release.dump_scenario([\"$name\", \"-p\", \"/scenarios\", \"-d\", \"$discarded_event_number\"])"
    "${kubectl[@]}" exec "$deploy" -- tar cf - /scenarios | tar xf - -C "$path"
}

main() {
    cmdline "${ARGS[@]}"
    dump-scenario
}

main
