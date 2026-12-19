# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.MonitoringChannel do
  @moduledoc """
  Monitoring CHannel
  """

  use TrentoWeb, :channel

  require Logger

  @impl true
  def join("monitoring:" <> resource_name, _payload, socket)
      when resource_name in ["hosts", "clusters"] do
    case Trento.Checks.subscribe_to_events() do
      :ok ->
        :ok

      error ->
        Logger.warning("Cannot subscribe to the periodic checks events: #{inspect(error)}")
    end

    {:ok, socket}
  end

  def join("monitoring:" <> _resource_name, _payload, socket), do: {:ok, socket}

  @impl true
  def handle_info(
        {:checks_execution_requested, :host, target_id, requested_at},
        %{topic: "monitoring:hosts"} = socket
      ) do
    push(socket, "host_checks_execution_requested", %{id: target_id, requested_at: requested_at})

    {:noreply, socket}
  end

  def handle_info(
        {:checks_execution_requested, :cluster, target_id, requested_at},
        %{topic: "monitoring:clusters"} = socket
      ) do
    push(socket, "cluster_checks_execution_requested", %{
      id: target_id,
      requested_at: requested_at
    })

    {:noreply, socket}
  end

  def handle_info(
        {:checks_frequency_updated, :host, target_id},
        %{topic: "monitoring:hosts"} = socket
      ) do
    push(socket, "host_checks_frequency_updated", %{id: target_id})

    {:noreply, socket}
  end

  def handle_info(
        {:checks_frequency_updated, :cluster, target_id},
        %{topic: "monitoring:clusters"} = socket
      ) do
    push(socket, "cluster_checks_frequency_updated", %{id: target_id})

    {:noreply, socket}
  end

  def handle_info(_message, socket), do: {:noreply, socket}
end
