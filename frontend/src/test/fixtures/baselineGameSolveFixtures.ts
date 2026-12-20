// Generated verbatim from app.workers.game_solve_worker on baseline_sample.yaml

export const BASELINE_GAME_SOLVE_M1 = {
  "core_version": "0.1.0",
  "mechanism": "M1",
  "players": [
    "H1",
    "H2",
    "H3"
  ],
  "sharing_levels": [
    0.0,
    0.5,
    1.0
  ],
  "payoff_table": [
    {
      "profile": [
        0.0,
        0.0,
        0.0
      ],
      "profile_key": "0,0,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.0,
        0.5
      ],
      "profile_key": "0,0,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.0,
        1.0
      ],
      "profile_key": "0,0,1",
      "payoffs": {
        "H1": -365.0,
        "H2": -12443.0,
        "H3": -1523.0
      },
      "expected_social_cost": 14331.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -12443.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -12443.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -12443.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        0.0
      ],
      "profile_key": "0,0.5,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        0.5
      ],
      "profile_key": "0,0.5,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        1.0
      ],
      "profile_key": "0,0.5,1",
      "payoffs": {
        "H1": -365.0,
        "H2": -12443.0,
        "H3": -1523.0
      },
      "expected_social_cost": 14331.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -12443.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -12443.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -12443.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        0.0
      ],
      "profile_key": "0,1,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        0.5
      ],
      "profile_key": "0,1,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        1.0
      ],
      "profile_key": "0,1,1",
      "payoffs": {
        "H1": -365.0,
        "H2": -12443.0,
        "H3": -1523.0
      },
      "expected_social_cost": 14331.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -12443.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -12443.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -12443.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.0,
        0.0
      ],
      "profile_key": "0.5,0,0",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.0,
        0.5
      ],
      "profile_key": "0.5,0,0.5",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.0,
        1.0
      ],
      "profile_key": "0.5,0,1",
      "payoffs": {
        "H1": -451.4,
        "H2": -9748.4,
        "H3": -1523.0
      },
      "expected_social_cost": 11722.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -9748.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -9748.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -9748.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.5,
        0.0
      ],
      "profile_key": "0.5,0.5,0",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.5,
        0.5
      ],
      "profile_key": "0.5,0.5,0.5",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.5,
        1.0
      ],
      "profile_key": "0.5,0.5,1",
      "payoffs": {
        "H1": -451.4,
        "H2": -9748.4,
        "H3": -1523.0
      },
      "expected_social_cost": 11722.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -9748.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -9748.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -9748.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        1.0,
        0.0
      ],
      "profile_key": "0.5,1,0",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        1.0,
        0.5
      ],
      "profile_key": "0.5,1,0.5",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        1.0,
        1.0
      ],
      "profile_key": "0.5,1,1",
      "payoffs": {
        "H1": -451.4,
        "H2": -9748.4,
        "H3": -1523.0
      },
      "expected_social_cost": 11722.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -9748.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -9748.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -9748.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.0,
        0.0
      ],
      "profile_key": "1,0,0",
      "payoffs": {
        "H1": -631.1,
        "H2": -7352.6,
        "H3": -1460.0
      },
      "expected_social_cost": 9443.7,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -7352.6,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.0,
        0.5
      ],
      "profile_key": "1,0,0.5",
      "payoffs": {
        "H1": -631.1,
        "H2": -7352.6,
        "H3": -1460.0
      },
      "expected_social_cost": 9443.7,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -7352.6,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.0,
        1.0
      ],
      "profile_key": "1,0,1",
      "payoffs": {
        "H1": -631.1,
        "H2": -6454.85,
        "H3": -1507.25
      },
      "expected_social_cost": 8593.2,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -6454.85,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -6454.85,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -6454.85,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1507.25,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 47.25,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.5,
        0.0
      ],
      "profile_key": "1,0.5,0",
      "payoffs": {
        "H1": -631.1,
        "H2": -7352.6,
        "H3": -1460.0
      },
      "expected_social_cost": 9443.7,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -7352.6,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.5,
        0.5
      ],
      "profile_key": "1,0.5,0.5",
      "payoffs": {
        "H1": -631.1,
        "H2": -7352.6,
        "H3": -1460.0
      },
      "expected_social_cost": 9443.7,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -7352.6,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.5,
        1.0
      ],
      "profile_key": "1,0.5,1",
      "payoffs": {
        "H1": -631.1,
        "H2": -6454.85,
        "H3": -1507.25
      },
      "expected_social_cost": 8593.2,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -6454.85,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -6454.85,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -6454.85,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1507.25,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 47.25,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        1.0,
        0.0
      ],
      "profile_key": "1,1,0",
      "payoffs": {
        "H1": -631.1,
        "H2": -7352.6,
        "H3": -1460.0
      },
      "expected_social_cost": 9443.7,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -7352.6,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        1.0,
        0.5
      ],
      "profile_key": "1,1,0.5",
      "payoffs": {
        "H1": -631.1,
        "H2": -7352.6,
        "H3": -1460.0
      },
      "expected_social_cost": 9443.7,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -7352.6,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -7352.6,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        1.0,
        1.0
      ],
      "profile_key": "1,1,1",
      "payoffs": {
        "H1": -631.1,
        "H2": -6454.85,
        "H3": -1507.25
      },
      "expected_social_cost": 8593.2,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -6454.85,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -6454.85,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -6454.85,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1507.25,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 47.25,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    }
  ],
  "equilibrium_count": 6,
  "strict_equilibrium_count": 0,
  "weak_equilibrium_count": 6,
  "equilibria": [
    {
      "profile": [
        0.0,
        0.0,
        0.0
      ],
      "profile_key": "0,0,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -266.1
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.0,
        0.5
      ],
      "profile_key": "0,0,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -266.1
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        0.0
      ],
      "profile_key": "0,0.5,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -266.1
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        0.5
      ],
      "profile_key": "0,0.5,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -266.1
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        0.0
      ],
      "profile_key": "0,1,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -266.1
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 0.5,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        0.5
      ],
      "profile_key": "0,1,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -266.1
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 0.5,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    }
  ],
  "epsilon_fallback": null,
  "weak_dominance_zero": [
    {
      "player": "H1",
      "candidate": 0.0,
      "weakly_best_everywhere": true,
      "weakly_dominant": true,
      "strict_advantage_over_each_alt": [
        {
          "alternative_strategy": 0.5,
          "strictly_better_somewhere": true
        },
        {
          "alternative_strategy": 1.0,
          "strictly_better_somewhere": true
        }
      ],
      "counterexamples": []
    },
    {
      "player": "H2",
      "candidate": 0.0,
      "weakly_best_everywhere": true,
      "weakly_dominant": false,
      "strict_advantage_over_each_alt": [
        {
          "alternative_strategy": 0.5,
          "strictly_better_somewhere": false
        },
        {
          "alternative_strategy": 1.0,
          "strictly_better_somewhere": false
        }
      ],
      "counterexamples": []
    },
    {
      "player": "H3",
      "candidate": 0.0,
      "weakly_best_everywhere": true,
      "weakly_dominant": false,
      "strict_advantage_over_each_alt": [
        {
          "alternative_strategy": 0.5,
          "strictly_better_somewhere": false
        },
        {
          "alternative_strategy": 1.0,
          "strictly_better_somewhere": true
        }
      ],
      "counterexamples": []
    }
  ],
  "efficiency": {
    "has_pure_equilibrium": true,
    "metric_kind": "ratio",
    "social_optimum_profile": [
      1.0,
      0.0,
      1.0
    ],
    "social_optimum_cost": 8593.2,
    "worst_equilibrium_profile": [
      0.0,
      0.0,
      0.0
    ],
    "worst_equilibrium_cost": 15465.0,
    "best_equilibrium_profile": [
      0.0,
      0.0,
      0.0
    ],
    "best_equilibrium_cost": 15465.0,
    "poa": 1.799678815807848,
    "pos": 1.799678815807848,
    "poa_gap": 6871.8,
    "pos_gap": 6871.8,
    "epsilon_fallback": null,
    "fallback_social_cost": null,
    "fallback_ratio": null,
    "fallback_gap": null
  },
  "m3_pool_profile": [
    1.0,
    1.0,
    1.0
  ],
  "m3_pool_cost": 8593.2,
  "m3_opt_profile": [
    1.0,
    0.0,
    1.0
  ],
  "m3_opt_cost": 8593.2,
  "headline_profile": [
    0.0,
    0.0,
    0.0
  ],
  "headline_metrics": {
    "total_demand": 135.5,
    "unmet_demand": 11.8,
    "demand_fulfillment_rate": 91.29151291512915,
    "transport_cost": 0.0,
    "substitution_cost": 0.0,
    "retained_inventory": 64.3,
    "future_exposure": 73.3,
    "social_cost": 15465.0
  },
  "m0_metrics": {
    "total_demand": 135.5,
    "unmet_demand": 11.8,
    "demand_fulfillment_rate": 91.29151291512915,
    "transport_cost": 0.0,
    "substitution_cost": 0.0,
    "retained_inventory": 64.3,
    "future_exposure": 73.3,
    "social_cost": 15465.0
  },
  "m3_pool_metrics": {
    "total_demand": 135.5,
    "unmet_demand": 4.6,
    "demand_fulfillment_rate": 96.60516605166052,
    "transport_cost": 29.7,
    "substitution_cost": 0.0,
    "retained_inventory": 57.1,
    "future_exposure": 79.27,
    "social_cost": 8593.2
  },
  "m3_opt_metrics": {
    "total_demand": 135.5,
    "unmet_demand": 4.6,
    "demand_fulfillment_rate": 96.60516605166052,
    "transport_cost": 29.7,
    "substitution_cost": 0.0,
    "retained_inventory": 57.1,
    "future_exposure": 79.27,
    "social_cost": 8593.2
  },
  "cooperation_efficiency": 0.0
};

export const BASELINE_GAME_SOLVE_M2 = {
  "core_version": "0.1.0",
  "mechanism": "M2",
  "players": [
    "H1",
    "H2",
    "H3"
  ],
  "sharing_levels": [
    0.0,
    0.5,
    1.0
  ],
  "payoff_table": [
    {
      "profile": [
        0.0,
        0.0,
        0.0
      ],
      "profile_key": "0,0,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.0,
        0.5
      ],
      "profile_key": "0,0,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.0,
        1.0
      ],
      "profile_key": "0,0,1",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 1197.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -12443.0,
              "delta": 1197.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -12443.0,
              "delta": 1197.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        0.0
      ],
      "profile_key": "0,0.5,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -560.6,
              "delta": -195.6,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        0.5
      ],
      "profile_key": "0,0.5,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -560.6,
              "delta": -195.6,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        1.0
      ],
      "profile_key": "0,0.5,1",
      "payoffs": {
        "H1": -365.0,
        "H2": -12443.0,
        "H3": -1523.0
      },
      "expected_social_cost": 14331.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -560.6,
              "delta": -195.6,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -12443.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -1197.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -12443.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        0.0
      ],
      "profile_key": "0,1,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        0.5
      ],
      "profile_key": "0,1,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -13640.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -13640.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        1.0
      ],
      "profile_key": "0,1,1",
      "payoffs": {
        "H1": -365.0,
        "H2": -12443.0,
        "H3": -1523.0
      },
      "expected_social_cost": 14331.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": -86.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -266.1,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -12443.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -1197.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -12443.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.0,
        0.0
      ],
      "profile_key": "0.5,0,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 2694.6,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -10945.4,
              "delta": 2694.6,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -10945.4,
              "delta": 2694.6,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.0,
        0.5
      ],
      "profile_key": "0.5,0,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 2694.6,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -10945.4,
              "delta": 2694.6,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -10945.4,
              "delta": 2694.6,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.0,
        1.0
      ],
      "profile_key": "0.5,0,1",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 3891.6,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -10047.65,
              "delta": 3592.35,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -9748.4,
              "delta": 3891.6,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.5,
        0.0
      ],
      "profile_key": "0.5,0.5,0",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -560.6,
              "delta": -109.2,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -2694.6,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.5,
        0.5
      ],
      "profile_key": "0.5,0.5,0.5",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -560.6,
              "delta": -109.2,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -2694.6,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        0.5,
        1.0
      ],
      "profile_key": "0.5,0.5,1",
      "payoffs": {
        "H1": -451.4,
        "H2": -10047.65,
        "H3": -1507.25
      },
      "expected_social_cost": 12006.3,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -560.6,
              "delta": -109.2,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -10047.65,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 299.25,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -3592.35,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -9748.4,
              "delta": 299.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1507.25,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 47.25,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        1.0,
        0.0
      ],
      "profile_key": "0.5,1,0",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -2694.6,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        1.0,
        0.5
      ],
      "profile_key": "0.5,1,0.5",
      "payoffs": {
        "H1": -451.4,
        "H2": -10945.4,
        "H3": -1460.0
      },
      "expected_social_cost": 12856.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -10945.4,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -2694.6,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -10945.4,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1523.0,
              "delta": -63.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.5,
        1.0,
        1.0
      ],
      "profile_key": "0.5,1,1",
      "payoffs": {
        "H1": -451.4,
        "H2": -9748.4,
        "H3": -1523.0
      },
      "expected_social_cost": 11722.8,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 0.5,
          "payoff": -451.4,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 86.4,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 86.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -631.1,
              "delta": -179.7,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -9748.4,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -3891.6,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -10047.65,
              "delta": -299.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1523.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 63.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 63.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.0,
        0.0
      ],
      "profile_key": "1,0,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 6287.4,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -8849.6,
              "delta": 4790.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -7352.6,
              "delta": 6287.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.0,
        0.5
      ],
      "profile_key": "1,0,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 6287.4,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -8849.6,
              "delta": 4790.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -7352.6,
              "delta": 6287.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.0,
        1.0
      ],
      "profile_key": "1,0,1",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "expected_social_cost": 15465.0,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -365.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -365.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.0,
          "payoff": -13640.0,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 7185.15,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -8849.6,
              "delta": 4790.4,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -6454.85,
              "delta": 7185.15,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.5,
        0.0
      ],
      "profile_key": "1,0.5,0",
      "payoffs": {
        "H1": -560.6,
        "H2": -8849.6,
        "H3": -1460.0
      },
      "expected_social_cost": 10870.2,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -560.6,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 195.6,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 195.6,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 109.2,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -8849.6,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 1497.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -4790.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -7352.6,
              "delta": 1497.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.5,
        0.5
      ],
      "profile_key": "1,0.5,0.5",
      "payoffs": {
        "H1": -560.6,
        "H2": -8849.6,
        "H3": -1460.0
      },
      "expected_social_cost": 10870.2,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -560.6,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 195.6,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 195.6,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 109.2,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -8849.6,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 1497.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -4790.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -7352.6,
              "delta": 1497.0,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        0.5,
        1.0
      ],
      "profile_key": "1,0.5,1",
      "payoffs": {
        "H1": -560.6,
        "H2": -8849.6,
        "H3": -1460.0
      },
      "expected_social_cost": 10870.2,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -560.6,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 195.6,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 195.6,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 109.2,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 0.5,
          "payoff": -8849.6,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 2394.75,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -4790.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -6454.85,
              "delta": 2394.75,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        1.0,
        0.0
      ],
      "profile_key": "1,1,0",
      "payoffs": {
        "H1": -631.1,
        "H2": -7352.6,
        "H3": -1460.0
      },
      "expected_social_cost": 9443.7,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -7352.6,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -6287.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -8849.6,
              "delta": -1497.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.0,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        1.0,
        0.5
      ],
      "profile_key": "1,1,0.5",
      "payoffs": {
        "H1": -631.1,
        "H2": -7352.6,
        "H3": -1460.0
      },
      "expected_social_cost": 9443.7,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -7352.6,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -6287.4,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -8849.6,
              "delta": -1497.0,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 0.5,
          "payoff": -1460.0,
          "is_best_response": true,
          "is_strict_best_response": false,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": true,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 0.0,
              "is_profitable": false,
              "is_payoff_equivalent": true
            },
            {
              "strategy": 1.0,
              "alternative_payoff": -1507.25,
              "delta": -47.25,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    },
    {
      "profile": [
        1.0,
        1.0,
        1.0
      ],
      "profile_key": "1,1,1",
      "payoffs": {
        "H1": -631.1,
        "H2": -6454.85,
        "H3": -1507.25
      },
      "expected_social_cost": 8593.2,
      "best_responses": [
        {
          "hospital": "H1",
          "strategy": 1.0,
          "payoff": -631.1,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 266.1,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -365.0,
              "delta": 266.1,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -451.4,
              "delta": 179.7,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H2",
          "strategy": 1.0,
          "payoff": -6454.85,
          "is_best_response": true,
          "is_strict_best_response": true,
          "has_profitable_deviation": false,
          "has_payoff_equivalent_alternative": false,
          "regret": 0.0,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -13640.0,
              "delta": -7185.15,
              "is_profitable": false,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -8849.6,
              "delta": -2394.75,
              "is_profitable": false,
              "is_payoff_equivalent": false
            }
          ]
        },
        {
          "hospital": "H3",
          "strategy": 1.0,
          "payoff": -1507.25,
          "is_best_response": false,
          "is_strict_best_response": false,
          "has_profitable_deviation": true,
          "has_payoff_equivalent_alternative": false,
          "regret": 47.25,
          "alternatives": [
            {
              "strategy": 0.0,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            },
            {
              "strategy": 0.5,
              "alternative_payoff": -1460.0,
              "delta": 47.25,
              "is_profitable": true,
              "is_payoff_equivalent": false
            }
          ]
        }
      ]
    }
  ],
  "equilibrium_count": 6,
  "strict_equilibrium_count": 0,
  "weak_equilibrium_count": 6,
  "equilibria": [
    {
      "profile": [
        0.0,
        0.0,
        0.0
      ],
      "profile_key": "0,0,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.0,
        0.5
      ],
      "profile_key": "0,0,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        0.0
      ],
      "profile_key": "0,0.5,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -195.6
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        0.5,
        0.5
      ],
      "profile_key": "0,0.5,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -195.6
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        0.0
      ],
      "profile_key": "0,1,0",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -266.1
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 0.5,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    },
    {
      "profile": [
        0.0,
        1.0,
        0.5
      ],
      "profile_key": "0,1,0.5",
      "payoffs": {
        "H1": -365.0,
        "H2": -13640.0,
        "H3": -1460.0
      },
      "strict": false,
      "expected_social_cost": 15465.0,
      "deviations": [
        {
          "hospital": "H1",
          "alternatives": [
            {
              "strategy": 0.5,
              "payoff": -86.4
            },
            {
              "strategy": 1.0,
              "payoff": -266.1
            }
          ]
        },
        {
          "hospital": "H2",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 0.5,
              "payoff": 0.0
            }
          ]
        },
        {
          "hospital": "H3",
          "alternatives": [
            {
              "strategy": 0.0,
              "payoff": 0.0
            },
            {
              "strategy": 1.0,
              "payoff": -63.0
            }
          ]
        }
      ]
    }
  ],
  "epsilon_fallback": null,
  "weak_dominance_zero": [
    {
      "player": "H1",
      "candidate": 0.0,
      "weakly_best_everywhere": true,
      "weakly_dominant": true,
      "strict_advantage_over_each_alt": [
        {
          "alternative_strategy": 0.5,
          "strictly_better_somewhere": true
        },
        {
          "alternative_strategy": 1.0,
          "strictly_better_somewhere": true
        }
      ],
      "counterexamples": []
    },
    {
      "player": "H2",
      "candidate": 0.0,
      "weakly_best_everywhere": false,
      "weakly_dominant": false,
      "strict_advantage_over_each_alt": [
        {
          "alternative_strategy": 0.5,
          "strictly_better_somewhere": false
        },
        {
          "alternative_strategy": 1.0,
          "strictly_better_somewhere": false
        }
      ],
      "counterexamples": [
        {
          "alternative_strategy": 0.5,
          "counterexample_profile": [
            0.0,
            0.5,
            1.0
          ],
          "deviation_gain": 1197.0
        },
        {
          "alternative_strategy": 1.0,
          "counterexample_profile": [
            0.0,
            1.0,
            1.0
          ],
          "deviation_gain": 1197.0
        }
      ]
    },
    {
      "player": "H3",
      "candidate": 0.0,
      "weakly_best_everywhere": true,
      "weakly_dominant": false,
      "strict_advantage_over_each_alt": [
        {
          "alternative_strategy": 0.5,
          "strictly_better_somewhere": false
        },
        {
          "alternative_strategy": 1.0,
          "strictly_better_somewhere": true
        }
      ],
      "counterexamples": []
    }
  ],
  "efficiency": {
    "has_pure_equilibrium": true,
    "metric_kind": "ratio",
    "social_optimum_profile": [
      1.0,
      0.0,
      1.0
    ],
    "social_optimum_cost": 8593.2,
    "worst_equilibrium_profile": [
      0.0,
      0.0,
      0.0
    ],
    "worst_equilibrium_cost": 15465.0,
    "best_equilibrium_profile": [
      0.0,
      0.0,
      0.0
    ],
    "best_equilibrium_cost": 15465.0,
    "poa": 1.799678815807848,
    "pos": 1.799678815807848,
    "poa_gap": 6871.8,
    "pos_gap": 6871.8,
    "epsilon_fallback": null,
    "fallback_social_cost": null,
    "fallback_ratio": null,
    "fallback_gap": null
  },
  "m3_pool_profile": [
    1.0,
    1.0,
    1.0
  ],
  "m3_pool_cost": 8593.2,
  "m3_opt_profile": [
    1.0,
    0.0,
    1.0
  ],
  "m3_opt_cost": 8593.2,
  "headline_profile": [
    0.0,
    0.0,
    0.0
  ],
  "headline_metrics": {
    "total_demand": 135.5,
    "unmet_demand": 11.8,
    "demand_fulfillment_rate": 91.29151291512915,
    "transport_cost": 0.0,
    "substitution_cost": 0.0,
    "retained_inventory": 64.3,
    "future_exposure": 73.3,
    "social_cost": 15465.0
  },
  "m0_metrics": {
    "total_demand": 135.5,
    "unmet_demand": 11.8,
    "demand_fulfillment_rate": 91.29151291512915,
    "transport_cost": 0.0,
    "substitution_cost": 0.0,
    "retained_inventory": 64.3,
    "future_exposure": 73.3,
    "social_cost": 15465.0
  },
  "m3_pool_metrics": {
    "total_demand": 135.5,
    "unmet_demand": 4.6,
    "demand_fulfillment_rate": 96.60516605166052,
    "transport_cost": 29.7,
    "substitution_cost": 0.0,
    "retained_inventory": 57.1,
    "future_exposure": 79.27,
    "social_cost": 8593.2
  },
  "m3_opt_metrics": {
    "total_demand": 135.5,
    "unmet_demand": 4.6,
    "demand_fulfillment_rate": 96.60516605166052,
    "transport_cost": 29.7,
    "substitution_cost": 0.0,
    "retained_inventory": 57.1,
    "future_exposure": 79.27,
    "social_cost": 8593.2
  },
  "cooperation_efficiency": 0.0
};
