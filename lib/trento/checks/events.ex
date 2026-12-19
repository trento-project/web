# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Checks.Events do
  @moduledoc """
  Behaviour and dispatcher for the events of the periodic checks executions and of the
  checks frequency of the targets.

  The default implementation is `Trento.Infrastructure.Checks.PubSubEvents`.
  """

  alias Trento.Checks.Enums.TargetType

  @doc """
  Subscribes the calling process to the events of the periodic checks executions and of
  the checks frequency of the targets.
  """
  @callback subscribe() :: :ok | {:error, term()}

  @doc """
  Publishes that the checks of a target were requested periodically.
  """
  @callback broadcast_execution_requested(TargetType.t(), String.t(), DateTime.t()) :: :ok

  @doc """
  Publishes that the checks frequency settings of a target changed.
  """
  @callback broadcast_checks_frequency_updated(TargetType.t(), String.t()) :: :ok

  def subscribe, do: impl().subscribe()

  def broadcast_execution_requested(target_type, target_id, requested_at),
    do: impl().broadcast_execution_requested(target_type, target_id, requested_at)

  def broadcast_checks_frequency_updated(target_type, target_id),
    do: impl().broadcast_checks_frequency_updated(target_type, target_id)

  defp impl, do: Application.fetch_env!(:trento, Trento.Checks)[:events_adapter]
end
