# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Infrastructure.Commanded.EventHandlers.ChecksTargetSettingsCleanupEventHandlerTest do
  use ExUnit.Case
  use Trento.DataCase

  import Trento.Factory

  alias Trento.Checks
  alias Trento.Clusters.Events.{ClusterDeregistered, ClusterRestored}
  alias Trento.Hosts.Events.{HostDeregistered, HostRestored}
  alias Trento.Infrastructure.Commanded.EventHandlers.ChecksTargetSettingsCleanupEventHandler

  test "should delete the settings of a deregistered host" do
    %{target_id: host_id} = insert(:checks_target_settings, target_type: :host)
    %{target_id: other_id} = insert(:checks_target_settings, target_type: :host)
    insert(:checks_target_settings, target_type: :cluster, target_id: host_id)

    assert :ok =
             ChecksTargetSettingsCleanupEventHandler.handle(
               %HostDeregistered{host_id: host_id, deregistered_at: DateTime.utc_now()},
               metadata()
             )

    assert nil == Checks.get_target_settings(:host, host_id)
    refute nil == Checks.get_target_settings(:host, other_id)
    refute nil == Checks.get_target_settings(:cluster, host_id)
  end

  test "should delete the settings of a deregistered cluster" do
    %{target_id: cluster_id} = insert(:checks_target_settings, target_type: :cluster)

    assert :ok =
             ChecksTargetSettingsCleanupEventHandler.handle(
               %ClusterDeregistered{cluster_id: cluster_id, deregistered_at: DateTime.utc_now()},
               metadata()
             )

    assert nil == Checks.get_target_settings(:cluster, cluster_id)
  end

  test "should delete the settings left on a restored host" do
    %{target_id: host_id} = insert(:checks_target_settings, target_type: :host)

    assert :ok =
             ChecksTargetSettingsCleanupEventHandler.handle(
               %HostRestored{host_id: host_id},
               metadata()
             )

    assert nil == Checks.get_target_settings(:host, host_id)
  end

  test "should delete the settings left on a restored cluster" do
    %{target_id: cluster_id} = insert(:checks_target_settings, target_type: :cluster)

    assert :ok =
             ChecksTargetSettingsCleanupEventHandler.handle(
               %ClusterRestored{cluster_id: cluster_id},
               metadata()
             )

    assert nil == Checks.get_target_settings(:cluster, cluster_id)
  end

  test "should keep the settings stored after the event" do
    restored_at = DateTime.utc_now()

    %{target_id: host_id} =
      insert(:checks_target_settings,
        target_type: :host,
        updated_at: DateTime.add(restored_at, 1)
      )

    assert :ok =
             ChecksTargetSettingsCleanupEventHandler.handle(
               %HostRestored{host_id: host_id},
               %{created_at: restored_at}
             )

    refute nil == Checks.get_target_settings(:host, host_id)
  end

  defp metadata, do: %{created_at: DateTime.utc_now()}
end
