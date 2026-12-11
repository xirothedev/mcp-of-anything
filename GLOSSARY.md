# mcp-of-anything

The hub that gives AI agents one MCP endpoint for internet tools, with grouped access control and a catalog that grows without growing the prompt.

## Language

**Tool**:
One callable capability in the catalog, identified by a stable name and described by a summary, an input schema, and a **Tool Group**.
_Avoid_: action, function, endpoint.

**Tool Group**:
A named set of **Tools** that a **Tenant** enables or disables as a unit, such as network or documents.
_Avoid_: category, module, plugin.

**Catalog**:
The complete versioned set of **Tools** and their metadata that the **Tool Registry** indexes and serves.
_Avoid_: list, inventory.

**Tool Registry**:
The runtime service that indexes the **Catalog**, resolves enabled **Tool Groups** per **Tenant**, and answers discovery for agents.
_Avoid_: hub, catalog.

**Hub**:
The client-facing MCP endpoint where agents connect, at the path /mcp.
_Avoid_: server, gateway.

**Meta-tool**:
One of the small fixed tools (search, describe, run, and later execute) through which an agent reaches every other **Tool**.
_Avoid_: dispatcher, router.

**Code mode**:
The interaction style in which an agent works through **Meta-tools** and short code instead of a full tool listing.

**Tenant**:
An account that owns API keys, enabled **Tool Groups**, and usage quotas.
_Avoid_: user, client, customer.

**Quota Tier**:
A named set of limits (anonymous, free, pro) attached to a **Tenant** or API key.
_Avoid_: plan.
