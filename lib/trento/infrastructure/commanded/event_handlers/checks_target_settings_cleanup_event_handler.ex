# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Infrastructure.Commanded.EventHandlers.ChecksTargetSettingsCleanupEventHandler do
  @moduledoc """
  Deletes the checks frequency settings of the deregistered hosts and clusters,
  so that a restored target uses the global ones.

  The settings are deleted again at restore. Only the settings stored before the event are
  deleted, so that the ones saved for a restored target while this handler runs late are
  kept.

  The roll-up archives the events of a deregistered target at once, so a deletion missed
  by a crash or a restart of this handler is never retried here:
  `Trento.Infrastructure.Jobs.ChecksTargetSettingsCleaningJob` deletes those every day.
  """

  use Commanded.Event.Handler,
    application: Trento.Commanded,
    name: "checks_target_settings_cleanup_event_handler",
    start_from: :current

  alias Trento.Checks
  alias Trento.Clusters.Events.{ClusterDeregistered, ClusterRestored}
  alias Trento.Hosts.Events.{HostDeregistered, HostRestored}

  @target_events [HostDeregistered, HostRestored, ClusterDeregistered, ClusterRestored]

  def handle(%event_type{} = event, %{created_at: created_at})
      when event_type in @target_events do
    {target_type, target_id} = target(event)

    Checks.delete_target_settings(target_type, target_id, changed_before: created_at)
  end

  defp target(%{host_id: host_id}), do: {:host, host_id}
  defp target(%{cluster_id: cluster_id}), do: {:cluster, cluster_id}
end
