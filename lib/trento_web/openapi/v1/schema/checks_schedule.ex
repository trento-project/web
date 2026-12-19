# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.OpenApi.V1.Schema.Checks.ChecksSchedule do
  @moduledoc false
  require OpenApiSpex
  alias OpenApiSpex.Schema
  alias TrentoWeb.OpenApi.V1.Schema.Platform.ChecksFrequency

  OpenApiSpex.schema(
    %{
      title: "ChecksScheduleV1",
      description:
        "The checks schedule of a host or cluster: the settings in use, whether they are the global ones, its next execution, and whether its checks are due.",
      type: :object,
      additionalProperties: false,
      properties: %{
        enabled: %Schema{
          type: :boolean,
          description:
            "Whether the settings in use enable the periodic checks. The target runs them only when it can be checked, for example a host with selected checks: see next_execution_at.",
          example: true
        },
        frequency: %Schema{
          description:
            "How often the checks of the target run periodically. Null when the target follows the global settings and the environment disables them.",
          type: :object,
          nullable: true,
          oneOf: [ChecksFrequency]
        },
        global: %Schema{
          type: :boolean,
          description:
            "True when the target follows the global settings, false when it has its own schedule.",
          example: false
        },
        next_execution_at: %Schema{
          type: :string,
          format: :"date-time",
          nullable: true,
          description:
            "When the checks of the target run next. They can run earlier when they are due: see due. Null when they do not run periodically: the settings in use disable them, or the target can not be checked, for example a host without selected checks."
        },
        due: %Schema{
          type: :boolean,
          description:
            "Whether the checks are due and not requested yet. They run as soon as a run starts: the one of the current minute, when it has not run yet, or else the one at next_execution_at.",
          example: false
        }
      },
      required: [:enabled, :frequency, :global, :next_execution_at, :due],
      example: %{
        enabled: true,
        frequency: %{value: 6, unit: "hour"},
        global: false,
        next_execution_at: "2026-11-26T15:00:00.000000Z",
        due: false
      }
    },
    struct?: false
  )
end

defmodule TrentoWeb.OpenApi.V1.Schema.Checks.ChecksScheduleRequest do
  @moduledoc false
  require OpenApiSpex
  alias OpenApiSpex.Schema
  alias TrentoWeb.OpenApi.V1.Schema.Platform.ChecksFrequency

  OpenApiSpex.schema(
    %{
      title: "ChecksScheduleRequestV1",
      description: "The own checks schedule of a host or cluster.",
      type: :object,
      additionalProperties: false,
      properties: %{
        enabled: %Schema{
          type: :boolean,
          description: "Whether the own schedule enables the periodic checks of the target.",
          example: true
        },
        frequency: ChecksFrequency
      },
      required: [:enabled, :frequency],
      example: %{enabled: true, frequency: %{value: 6, unit: "hour"}}
    },
    struct?: false
  )
end
