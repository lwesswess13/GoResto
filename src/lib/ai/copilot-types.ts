export type SuggestedActionType =
  | "NAVIGATE"
  | "UPDATE_PRICE"
  | "CREATE_PROMO"
  | "TOGGLE_STOCK"
  | "HIGHLIGHT_QR"
  | "SEND_WHATSAPP";

export type SuggestedAction = {
  id: string;
  label: string;
  type: SuggestedActionType;
  payload: Record<string, unknown>;
};

export interface MenuDishStat {
  menuItemId: string;
  name: string;
  qty: number;
  priceDZD: number;
  costPriceDZD: number | null;
  missingCostPrice: boolean;
  revenueDZD: number;
  marginDZD: number | null;
  foodCostPercent: number | null;
  bcgCategory: "STAR" | "PUZZLE" | "PLOWHORSE" | "DOG";
}

export type AssistantCard =
  | {
      type: "MENU_PROFITABILITY";
      data: {
        periodDays: number;
        topDishes: MenuDishStat[];
        leastSoldDishes: MenuDishStat[];
        matrix?: Record<"STAR" | "PUZZLE" | "PLOWHORSE" | "DOG", MenuDishStat[]>;
      };
    }
  | {
      type: "ANOMALY_DETECTION";
      data: {
        alerts: Array<{
          severity: "HIGH" | "MEDIUM" | "LOW";
          title: string;
          detail: string;
          metric?: string;
        }>;
      };
    }
  | {
      type: "VIP_RETENTION";
      data: {
        inactiveDays: number;
        customers: Array<{
          name: string;
          phone: string;
          visits: number;
          lastDish?: string | null;
          draftMessage: string;
        }>;
      };
    }
  | {
      type: "CASH_CLOSE";
      data: {
        periodDays: number;
        totalDZD: number;
        dineInDZD: number;
        takeawayDZD: number;
        cashDZD: number;
        cardDZD: number;
        ordersCount: number;
      };
    }
  | {
      type: "EMPTY_STATE";
      data: {
        reason: string;
        ctaLabel: string;
        ctaHref: string;
      };
    };

export interface AssistantResponse {
  message: string;
  card?: AssistantCard;
  suggestedActions?: SuggestedAction[];
}
