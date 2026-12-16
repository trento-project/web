# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Infrastructure.Jobs.ChecksTargetSettingsCleaningJob do
  @moduledoc """
  Deletes the checks frequency settings of the deregistered and removed hosts and clusters,
  the ones that the cleanup at deregistration missed.
  """

  use Oban.Worker, max_attempts: 1, unique: [period: :infinity, states: :incomplete]

  @impl Oban.Worker
  def perform(%Oban.Job{}) do
    Trento.Checks.delete_stale_target_settings()

    :ok
  end
end
