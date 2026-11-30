
from dataclasses import dataclass

@dataclass(frozen=True)
class AgentSpec:
    agent_id: str
    name: str
    description: str
    capabilities: tuple
    risk_level: str = "low"
    requires_integration: bool = False

AGENT_REGISTRY = {
    agent.agent_id: agent
    for agent in [
        AgentSpec(
            "task", "Task Agent",
            "Creates, updates and organizes personal tasks.",
            ("create_task", "update_task", "list_tasks", "complete_task")
        ),
        AgentSpec(
            "calendar", "Calendar Agent",
            "Manages calendar events and scheduling.",
            ("create_event", "find_availability", "reschedule_event"),
            requires_integration=True
        ),
        AgentSpec(
            "reminder", "Reminder Agent",
            "Manages reminders and deadlines.",
            ("create_reminder", "list_reminders")
        ),
        AgentSpec(
            "finance", "Finance Agent",
            "Organizes financial records and spending information.",
            ("summarize_finances", "track_expenses")
        ),
        AgentSpec(
            "bill", "Bill Agent",
            "Tracks bills, due dates and payment reminders.",
            ("create_bill", "list_bills", "review_due_bills")
        ),
        AgentSpec(
            "subscription", "Subscription Agent",
            "Tracks subscriptions and renewal dates.",
            ("track_subscription", "review_renewals")
        ),
        AgentSpec(
            "document", "Document Agent",
            "Extracts and organizes information from documents.",
            ("extract_document", "summarize_document")
        ),
        AgentSpec(
            "email", "Email Agent",
            "Searches, drafts and organizes emails.",
            ("search_email", "draft_email", "organize_email"),
            risk_level="medium",
            requires_integration=True
        ),
        AgentSpec(
            "communication", "Communication Agent",
            "Prepares messages and communication drafts.",
            ("draft_message", "prepare_reply"),
            risk_level="medium"
        ),
        AgentSpec(
            "research", "Research Agent",
            "Researches topics and summarizes information.",
            ("research_topic", "summarize_research")
        ),
        AgentSpec(
            "shopping", "Shopping Agent",
            "Organizes shopping lists and purchase research.",
            ("create_shopping_list", "compare_products"),
            risk_level="medium"
        ),
        AgentSpec(
            "travel", "Travel Agent",
            "Helps organize trips, itineraries and bookings.",
            ("plan_trip", "create_itinerary"),
            risk_level="medium",
            requires_integration=True
        ),
        AgentSpec(
            "household", "Household Agent",
            "Organizes household responsibilities.",
            ("create_household_task", "organize_chores")
        ),
        AgentSpec(
            "goals", "Goals Agent",
            "Tracks personal goals and progress.",
            ("create_goal", "track_goal", "review_progress")
        ),
        AgentSpec(
            "productivity", "Productivity Agent",
            "Prioritizes work and creates daily plans.",
            ("prioritize_tasks", "generate_daily_plan")
        ),
        AgentSpec(
            "memory", "Memory Agent",
            "Retrieves and manages approved user preferences.",
            ("save_memory", "retrieve_memory", "update_memory")
        ),
        AgentSpec(
            "notification", "Notification Agent",
            "Prepares and manages user notifications.",
            ("create_notification", "list_notifications"),
            requires_integration=True
        ),
        AgentSpec(
            "security", "Security Agent",
            "Checks permissions and consequential action requirements.",
            ("check_permissions", "require_approval"),
            risk_level="high"
        ),
    ]
}

def get_agent(agent_id):
    return AGENT_REGISTRY.get(agent_id)

def list_agents():
    return [
        {
            "agent_id": agent.agent_id,
            "name": agent.name,
            "description": agent.description,
            "capabilities": list(agent.capabilities),
            "risk_level": agent.risk_level,
            "requires_integration": agent.requires_integration,
        }
        for agent in AGENT_REGISTRY.values()
    ]

def find_agents_for_capability(capability):
    return [
        agent
        for agent in AGENT_REGISTRY.values()
        if capability in agent.capabilities
    ]