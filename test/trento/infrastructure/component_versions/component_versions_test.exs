# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Infrastructure.ComponentVersionsTest do
  @moduledoc false

  use Trento.DataCase, async: false

  import Mox

  alias Trento.Infrastructure.ComponentVersions

  setup do
    stub(Trento.Support.HttpClient.Mock, :get, fn _, _, _ -> {:error, :nxdomain} end)

    :ok
  end

  describe "get_versions/0" do
    test "should return the version of the embedded wanda without any request" do
      wanda_version = to_string(Application.spec(:wanda, :vsn))

      assert %{wanda_version: ^wanda_version, checks_version: _} =
               ComponentVersions.get_versions()
    end

    test "should return the checks version from the checks catalog" do
      catalog_path = Path.join(System.tmp_dir!(), "checks-#{System.unique_integer([:positive])}")
      File.mkdir_p!(catalog_path)
      File.write!(Path.join(catalog_path, "VERSION"), "1.2.3\n")

      original = Application.fetch_env!(:wanda, Wanda.Catalog)

      Application.put_env(:wanda, Wanda.Catalog, catalog_paths: [catalog_path])

      on_exit(fn ->
        Application.put_env(:wanda, Wanda.Catalog, original)
        File.rm_rf!(catalog_path)
      end)

      assert %{checks_version: "1.2.3"} = ComponentVersions.get_versions()
    end
  end
end
