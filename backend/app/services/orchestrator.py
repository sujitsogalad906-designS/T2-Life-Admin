
from app.agents.registry import get_agent
from app.services.execution_agent import create_execution_plan


ACTION_AGENT_MAP = {
    "create_task": "task",
    "create_bill": "bill",
    "approval_required": "security",
}


def build_delegation_plan(command, execution_plan):
    if not isinstance(command, str) or not command.strip():
        raise ValueError("A valid command is required.")

    if not isinstance(execution_plan, dict):
        raise ValueError("A valid execution plan is required.")

    steps = execution_plan.get("steps")

    if not isinstance(steps, list) or not steps or len(steps) > 10:
        raise ValueError("The plan must contain between 1 and 10 steps.")

    delegations = []
    selected_agents = []
    approval_required = False
    overall_status = "ready"

    for index, step in enumerate(steps):
        if not isinstance(step, dict):
            raise ValueError("Invalid execution step.")

        action = step.get("action_type")

        if action == "ask_clarification":
            agent_id = "orchestrator"
            agent_name = "Central Orchestrator"
            status = "needs_clarification"
            overall_status = "needs_clarification"

        elif action == "unsupported":
            agent_id = "orchestrator"
            agent_name = "Central Orchestrator"
            status = "unsupported"

            if overall_status != "needs_clarification":
                overall_status = "unsupported"

        else:
            agent_id = ACTION_AGENT_MAP.get(action)

            if not agent_id:
                raise ValueError(
                    f"No specialist agent supports: {action}"
                )

            agent = get_agent(agent_id)

            if agent is None:
                raise ValueError(
                    f"Agent not registered: {agent_id}"
                )

            agent_name = agent.name

            requires_approval = (
                action == "approval_required"
                or step.get("requires_approval") is True
            )

            if requires_approval:
                approval_required = True
                status = "awaiting_approval"
            else:
                status = "ready"

            if agent_id not in selected_agents:
                selected_agents.append(agent_id)

        delegations.append({
            "step_number": index + 1,
            "agent_id": agent_id,
            "agent_name": agent_name,
            "action": action,
            "status": status,
            "requires_approval": (
                action == "approval_required"
                or step.get("requires_approval") is True
            ),
            "step": step,
        })

    if overall_status == "ready" and approval_required:
        overall_status = "approval_required"

    return {
        "orchestrator": "T2 Central Orchestrator",
        "status": overall_status,
        "command": command.strip(),
        "selected_agents": selected_agents,
        "delegations": delegations,
        "step_count": len(delegations),
        "approval_required": approval_required,
    }


def orchestrate_command(command):
    execution_plan = create_execution_plan(command)

    delegation_plan = build_delegation_plan(
        command,
        execution_plan
    )

    return {
        "success": True,
        "execution_plan": execution_plan,
        "orchestration": delegation_plan,
    }
