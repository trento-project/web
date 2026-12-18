# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Repo.Migrations.AddClusterIdIndexToHosts do
  use Ecto.Migration

  def change do
    create index(:hosts, [:cluster_id])
  end
end
