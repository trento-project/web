# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.OpenApi.ApiSpecTest do
  use ExUnit.Case

  alias TrentoWeb.OpenApi.ApiSpec

  defmodule TestController do
    use Phoenix.Controller
    use OpenApiSpex.ControllerSpecs

    operation :show,
      summary: "Dummy show"

    def show(_, _), do: nil
  end

  defmodule TestRouter do
    use Phoenix.Router

    scope "/api" do
      get "/not_versioned", TestController, :show
      get "/v1/route", TestController, :show
      get "/v2/route", TestController, :show
    end

    def available_api_versions, do: ["v2", "v1"]
  end

  defmodule V1 do
    use ApiSpec,
      api_version: "v1"
  end

  defmodule V2 do
    use ApiSpec,
      api_version: "v2"
  end

  defmodule Unversioned do
    use ApiSpec,
      api_version: "unversioned"
  end

  defmodule All do
    use ApiSpec,
      api_version: "all"
  end

  describe "ApiSpec" do
    test "should render only the v1 version routes" do
      expected_version = get_app_version() <> "-v1"

      assert %OpenApiSpex.OpenApi{
               info: %{
                 version: ^expected_version
               },
               paths: %{"/api/v1/route" => _}
             } = V1.spec(TestRouter)
    end

    test "should render only the v2 version routes" do
      expected_version = get_app_version() <> "-v2"

      assert %OpenApiSpex.OpenApi{
               info: %{
                 version: ^expected_version
               },
               paths: %{"/api/v2/route" => _}
             } = V2.spec(TestRouter)
    end

    test "should render unversioned routes" do
      expected_version = get_app_version() <> "-unversioned"

      assert %OpenApiSpex.OpenApi{
               info: %{
                 version: ^expected_version
               },
               paths: %{"/api/not_versioned" => _}
             } = Unversioned.spec(TestRouter)
    end

    test "should render all the specification with all routes" do
      expected_version = get_app_version()

      assert %OpenApiSpex.OpenApi{
               info: %{
                 version: ^expected_version
               },
               paths: %{"/api/not_versioned" => _, "/api/v1/route" => _, "/api/v2/route" => _}
             } = All.spec(TestRouter)
    end

    test "marks the legacy SUSE Manager settings routes as deprecated" do
      spec = TrentoWeb.OpenApi.V1.ApiSpec.spec()
      legacy_settings = spec.paths["/api/v1/settings/suse_manager"]

      for operation <- [:get, :post, :patch, :put, :delete] do
        assert Map.fetch!(legacy_settings, operation).deprecated
      end

      assert spec.paths["/api/v1/settings/suse_manager/test"].post.deprecated
    end

    test "includes the embedded wanda routes in the all specification" do
      spec = TrentoWeb.OpenApi.All.ApiSpec.spec()

      for path <- [
            "/api/v1/checks/catalog",
            "/api/v1/checks/executions",
            "/api/v1/groups/{group_id}/checks",
            "/api/v1/operations/executions",
            "/api/v2/checks/catalog",
            "/api/v3/checks/catalog"
          ] do
        assert Map.has_key?(spec.paths, path)
      end
    end

    test "includes the embedded wanda routes only in their own api version" do
      v1_paths = TrentoWeb.OpenApi.V1.ApiSpec.spec().paths
      v2_paths = TrentoWeb.OpenApi.V2.ApiSpec.spec().paths

      assert Map.has_key?(v1_paths, "/api/v1/checks/catalog")
      refute Map.has_key?(v1_paths, "/api/v2/checks/catalog")
      refute Map.has_key?(v1_paths, "/api/v3/checks/catalog")

      assert Map.has_key?(v2_paths, "/api/v2/checks/catalog")
      refute Map.has_key?(v2_paths, "/api/v1/checks/catalog")
    end

    test "declares only the wanda tags used by the merged routes" do
      spec = TrentoWeb.OpenApi.All.ApiSpec.spec()

      used_tags =
        for {_path, item} <- spec.paths,
            method <- [:get, :post, :put, :patch, :delete],
            operation = Map.get(item, method),
            operation != nil,
            tag <- operation.tags,
            into: MapSet.new(),
            do: tag

      declared_tags = MapSet.new(spec.tags, & &1.name)

      assert "Checks Engine" in used_tags
      assert "Operations Engine" in used_tags
      assert MapSet.subset?(declared_tags, used_tags)
    end

    test "does not include the wanda routes not served by the web endpoint" do
      spec = TrentoWeb.OpenApi.All.ApiSpec.spec()

      refute Map.has_key?(spec.paths, "/api")

      assert %{get: %{tags: tags}} = spec.paths["/api/healthz"]
      refute "Checks Engine" in tags
    end

    test "should use oas_server_url if configured" do
      on_exit(fn ->
        Application.put_env(:trento, :oas_server_url, nil)
      end)

      url = "https://my-trento.io"
      Application.put_env(:trento, :oas_server_url, url)

      assert %OpenApiSpex.OpenApi{
               servers: [
                 %{
                   url: ^url
                 }
               ]
             } = All.spec(TestRouter)
    end
  end

  defp get_app_version, do: to_string(Application.spec(:trento, :vsn))
end
