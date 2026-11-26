# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Infrastructure.Commanded.EventHandlers.ChecksTargetSettingsCleanupEventHandler do
  @moduledoc """
  Deletes the checks frequency settings of the deregistered hosts and clusters,
  so that a restored target uses the global ones.

  The settings are deleted again at restore. The roll-up archives the events of a
  deregistered target at once, so a deletion missed at deregistration, by a crash or a
  restart of this handler, is never retried.
  """

  use Commanded.Event.Handler,
    application: Trento.Commanded,
    name: "checks_target_settings_cleanup_event_handler",
    start_from: :current

  alias Trento.Checks
  alias Trento.Clusters.Events.{ClusterDeregistered, ClusterRestored}
  alias Trento.Hosts.Events.{HostDeregistered, HostRestored}

  @target_events [HostDeregistered, HostRestored, ClusterDeregistered, ClusterRestored]

  def handle(%event_type{} = event, _metadata) when event_type in @target_events do
    {target_type, target_id} = target(event)

    Checks.delete_target_settings(target_type, target_id)
  end

  defp target(%{host_id: host_id}), do: {:host, host_id}
  defp target(%{cluster_id: cluster_id}), do: {:cluster, cluster_id}
end
