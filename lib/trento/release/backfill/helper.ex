# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.Helper do
  @moduledoc """
  Helper functions for release backfill operations.
  """

  require Logger

  @default_aggregate_load_timeout 60_000

  def default_timeout, do: @default_aggregate_load_timeout

  def load_aggregate_isolated(task_supervisor, aggregate_module, id, timeout) do
    task =
      Task.Supervisor.async_nolink(task_supervisor, fn ->
        commanded().aggregate_state(aggregate_module, id, :infinity)
      end)

    case Task.yield(task, timeout) do
      {:ok, %^aggregate_module{} = aggregate} ->
        {:ok, aggregate}

      {:exit, reason} ->
        Logger.error(
          "Could not load the aggregate of #{resource_name(aggregate_module)} #{id} to backfill its health details: #{inspect(reason)}"
        )

        :error

      nil ->
        Task.shutdown(task, :brutal_kill)

        Logger.error(
          "Timed out loading the aggregate of #{resource_name(aggregate_module)} #{id} to backfill its health details"
        )

        :error
    end
  end

  defp resource_name(module) do
    case List.last(Module.split(module)) do
      "SapSystem" -> "SAP System"
      name -> name
    end
  end

  defp commanded, do: Application.fetch_env!(:trento, Trento.Commanded)[:adapter]
end
