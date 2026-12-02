# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.HealthControllerTest do
  @moduledoc false

  use TrentoWeb.ConnCase, async: true

  import OpenApiSpex.TestAssertions

  alias Ecto.Adapters.SQL.Sandbox
  alias TrentoWeb.OpenApi.Unversioned.ApiSpec

  setup do
    Sandbox.checkout(Wanda.Repo)

    %{api_spec: ApiSpec.spec()}
  end

  describe "Health" do
    test "report healthy state when database is up for /healthz endpoint", %{
      conn: conn,
      api_spec: api_spec
    } do
      response =
        conn
        |> get("/api/healthz")
        |> json_response(200)

      assert_schema(response, "HealthV1", api_spec)
      assert %{"database" => "pass", "wanda_database" => "pass"} = response
    end

    test "report healthy state for /readyz endpoint", %{
      conn: conn,
      api_spec: api_spec
    } do
      response =
        conn
        |> get("/api/readyz")
        |> json_response(200)

      assert_schema(response, "ReadyV1", api_spec)
    end
  end
end
