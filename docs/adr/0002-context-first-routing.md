# Context-first routing

Blade Forge owns the root home route and `/tools/*` experiment-unit routes. Future independent contexts claim a direct root-level prefix such as `/agent` or `/knowledge`, where Nginx can serve a separate application or reverse-proxy an upstream service. Discoverable contexts mount the shared Blade Forge global top navigation for cross-context return and discovery, while retaining their own visual language, internal navigation, and state. This allows separately deployable services without sacrificing a coherent entry point.
