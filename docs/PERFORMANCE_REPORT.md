# Performance observations

One local production-server navigation per route in headless Microsoft Edge. Home DOMContentLoaded 2971 ms and load 4703 ms. Studio DOMContentLoaded 359 ms and load 1254 ms. Learn DOMContentLoaded 503 ms and load 546 ms. Raw timing records appear in performance-accessibility.json.

These are single local observations with differing cache state. They do not establish an optimization gain or production latency distribution. The initial production compile completed in 13.4 seconds. The initial frontend suite ran 580 tests in 39.54 seconds. Real camera inference latency, mobile thermal behavior, memory trends and repeated controlled navigation benchmarks require further measurement.
