-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('USER_LOGIN_FAILED', 'USER_LOGIN_SUCCEEDED', 'USER_REGISTERED', 'RESTAURANT_STATUS_CHANGED', 'PERMISSION_MUTATED', 'FINANCIAL_REPORT_GENERATED', 'ORDER_CANCELLED', 'TENANT_ACCESS_DENIED', 'RATE_LIMIT_TRIGGERED', 'RESERVATION_CREATED', 'RESERVATION_MUTATED');

-- CreateEnum
CREATE TYPE "BugReportStatus" AS ENUM ('OPEN', 'ANALYZING', 'PR_READY', 'MERGED', 'REJECTED', 'FAILED');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENT', 'FIXED_DZD');

-- CreateEnum
CREATE TYPE "LoyaltyTier" AS ENUM ('BRONZE', 'ARGENT', 'OR');

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'MANAGER', 'SERVER', 'KITCHEN', 'CASHIER', 'STAFF', 'WAITER');

-- CreateEnum
CREATE TYPE "OrderItemStatus" AS ENUM ('QUEUED', 'COOKING', 'READY', 'SERVED');

-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('POS_WAITER', 'QR_GUEST');

-- CreateEnum
CREATE TYPE "OrderType" AS ENUM ('DINE_IN', 'TAKEAWAY', 'DELIVERY');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'EDAHABIA_CIB', 'QR_CODE', 'LOYALTY_POINTS', 'OTHER', 'CIB', 'EDAHABIA', 'GOPOINTS');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('COMPLETED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PhotoType" AS ENUM ('COVER', 'GALLERY', 'MENU');

-- CreateEnum
CREATE TYPE "PointTransactionType" AS ENUM ('EARNED', 'REDEEMED', 'EXPIRED', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "PrepStation" AS ENUM ('HOT_KITCHEN', 'COLD_KITCHEN', 'BAR', 'PASTRY', 'GRILL');

-- CreateEnum
CREATE TYPE "PromoScope" AS ENUM ('ALL_MENU', 'FOOD_ONLY', 'SELECTED_ITEMS');

-- CreateEnum
CREATE TYPE "ReportCategory" AS ENUM ('RESERVATION_ISSUE', 'BILLING_DISPUTE', 'ABUSE_OR_FAKE_REVIEW', 'HYGIENE_OR_QUALITY', 'TECHNICAL_BUG', 'SUSPENSION_APPEAL', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportReporterType" AS ENUM ('CUSTOMER', 'RESTAURATEUR');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ReservationSource" AS ENUM ('WEB', 'EMBED', 'KIOSK', 'WALK_IN');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'SEATED', 'COMPLETED', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_RESTAURANT', 'NO_SHOW', 'REJECTED', 'CANCELLED_BY_GUEST');

-- CreateEnum
CREATE TYPE "ReservationType" AS ENUM ('ONLINE', 'WALK_IN', 'PHONE');

-- CreateEnum
CREATE TYPE "RestaurantStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING_MODERATION', 'PUBLISHED', 'FLAGGED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TableLiveStatus" AS ENUM ('FREE', 'OCCUPIED', 'RESERVED', 'DIRTY_CLEANING');

-- CreateEnum
CREATE TYPE "TableOrderStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'OPEN', 'IN_PREPARATION', 'READY', 'SERVED', 'BILL_PRINTED', 'BILLED', 'PAID', 'REFUNDED', 'CANCELLED', 'READY_FOR_PICKUP', 'COMPLETED');

-- CreateEnum
CREATE TYPE "TableSessionStatus" AS ENUM ('ACTIVE', 'COMPLETED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'RESTAURATEUR_OWNER', 'RESTAURATEUR_STAFF', 'ADMIN', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "WaitlistStatus" AS ENUM ('WAITING', 'NOTIFIED', 'SEATED', 'CANCELLED', 'NO_SHOW');

-- CreateTable
CREATE TABLE "ai_improvement_reports" (
    "id" TEXT NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'PLATFORM',
    "restaurantId" TEXT,
    "summary" TEXT NOT NULL,
    "frictions" JSONB NOT NULL,
    "proposals" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedAt" TIMESTAMP(3),

    CONSTRAINT "ai_improvement_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_events" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "path" TEXT,
    "restaurantId" TEXT,
    "userId" TEXT,
    "query" TEXT,
    "step" TEXT,
    "errorMessage" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "actorId" TEXT,
    "ipHash" TEXT,
    "userAgent" TEXT,
    "resourceId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bug_reports" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "pageUrl" TEXT NOT NULL,
    "consoleErrors" JSONB,
    "userAgent" TEXT,
    "viewport" TEXT,
    "reporterId" TEXT,
    "status" "BugReportStatus" NOT NULL DEFAULT 'OPEN',
    "aiSummary" TEXT,
    "aiPatchDiff" TEXT,
    "prNumber" INTEGER,
    "prUrl" TEXT,
    "branchName" TEXT,
    "previewUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bug_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communes" (
    "id" SERIAL NOT NULL,
    "wilayaCode" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "postCode" TEXT,

    CONSTRAINT "communes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curated_list_items" (
    "id" TEXT NOT NULL,
    "listId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "personalTip" TEXT,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "curated_list_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curated_lists" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "likesCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "curated_lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_trust" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "noShowCount" INTEGER NOT NULL DEFAULT 0,
    "isBlocked" BOOLEAN NOT NULL DEFAULT false,
    "lastNoShowAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_trust_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "pointsBalance" INTEGER NOT NULL DEFAULT 0,
    "totalVisits" INTEGER NOT NULL DEFAULT 0,
    "totalSpentDZD" INTEGER NOT NULL DEFAULT 0,
    "lastVisitAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "averageSpendDZD" INTEGER NOT NULL DEFAULT 0,
    "guestProfileId" TEXT,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_cash_registers" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "totalCashDZD" INTEGER NOT NULL DEFAULT 0,
    "totalCardDZD" INTEGER NOT NULL DEFAULT 0,
    "totalOrdersCount" INTEGER NOT NULL DEFAULT 0,
    "totalCoversCount" INTEGER NOT NULL DEFAULT 0,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedByUserId" TEXT NOT NULL,
    "cashVarianceDZD" INTEGER,
    "countedCashDZD" INTEGER,
    "totalCibDZD" INTEGER NOT NULL DEFAULT 0,
    "totalEdahabiaDZD" INTEGER NOT NULL DEFAULT 0,
    "totalGoPointsDiscountDZD" INTEGER NOT NULL DEFAULT 0,
    "totalPromoDiscountDZD" INTEGER NOT NULL DEFAULT 0,
    "totalTipsDZD" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "daily_cash_registers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dining_areas" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "floor" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dining_areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dining_tables" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "areaId" TEXT,
    "name" TEXT NOT NULL,
    "minCovers" INTEGER NOT NULL DEFAULT 1,
    "maxCovers" INTEGER NOT NULL DEFAULT 4,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "liveStatus" "TableLiveStatus" NOT NULL DEFAULT 'FREE',
    "posX" INTEGER NOT NULL DEFAULT 0,
    "posY" INTEGER NOT NULL DEFAULT 0,
    "shape" TEXT NOT NULL DEFAULT 'SQUARE',
    "activeSessionPin" TEXT,
    "combinableWith" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isOnlineBookable" BOOLEAN NOT NULL DEFAULT true,
    "qrToken" TEXT,

    CONSTRAINT "dining_tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_profiles" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "userId" TEXT,
    "reliabilityScore" INTEGER NOT NULL DEFAULT 100,
    "totalBookings" INTEGER NOT NULL DEFAULT 0,
    "completedBookings" INTEGER NOT NULL DEFAULT 0,
    "noShowCount" INTEGER NOT NULL DEFAULT 0,
    "lateCancelCount" INTEGER NOT NULL DEFAULT 0,
    "lastBookingAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guest_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredients" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'g',
    "currentStock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "minThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costPerUnitDZD" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ingredients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_history" (
    "id" TEXT NOT NULL,
    "loyaltyPassId" TEXT NOT NULL,
    "restaurantId" TEXT,
    "pointsDelta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loyalty_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_passes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "qrCodeToken" TEXT NOT NULL,
    "pointsBalance" INTEGER NOT NULL DEFAULT 0,
    "tierStatus" "LoyaltyTier" NOT NULL DEFAULT 'BRONZE',
    "visitsCount" INTEGER NOT NULL DEFAULT 0,
    "totalSpentDZD" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loyalty_passes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_categories" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameAr" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "menu_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_item_ingredients" (
    "menuItemId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantityRequired" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "menu_item_ingredients_pkey" PRIMARY KEY ("menuItemId","ingredientId")
);

-- CreateTable
CREATE TABLE "menu_item_modifier_groups" (
    "menuItemId" TEXT NOT NULL,
    "modifierGroupId" TEXT NOT NULL,

    CONSTRAINT "menu_item_modifier_groups_pkey" PRIMARY KEY ("menuItemId","modifierGroupId")
);

-- CreateTable
CREATE TABLE "menu_item_variants" (
    "id" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceDeltaDZD" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "menu_item_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_items" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameAr" TEXT,
    "description" TEXT,
    "priceDZD" INTEGER NOT NULL,
    "imageUrl" TEXT,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "allergens" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "station" "PrepStation" NOT NULL DEFAULT 'HOT_KITCHEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modifier_groups" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minSelect" INTEGER NOT NULL DEFAULT 0,
    "maxSelect" INTEGER NOT NULL DEFAULT 1,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "modifier_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modifier_options" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceDeltaDZD" INTEGER NOT NULL DEFAULT 0,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "modifier_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "variantId" TEXT,
    "variantName" TEXT,
    "modifiersJson" JSONB,
    "station" "PrepStation" NOT NULL DEFAULT 'HOT_KITCHEN',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPriceDZD" INTEGER NOT NULL,
    "totalPriceDZD" INTEGER NOT NULL DEFAULT 0,
    "status" "OrderItemStatus" NOT NULL DEFAULT 'QUEUED',
    "notes" TEXT,
    "startedAt" TIMESTAMP(3),
    "readyAt" TIMESTAMP(3),
    "servedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidQuantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_payments" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "amountDZD" INTEGER NOT NULL,
    "tipDZD" INTEGER NOT NULL DEFAULT 0,
    "method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "status" "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
    "reference" TEXT,
    "clientMutationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cashReceivedDZD" INTEGER,
    "changeGivenDZD" INTEGER,

    CONSTRAINT "order_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'PRO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "passport_stamps" (
    "id" TEXT NOT NULL,
    "passportId" TEXT NOT NULL,
    "communeName" TEXT NOT NULL,
    "wilayaCode" TEXT NOT NULL,
    "visitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "passport_stamps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "point_transactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "type" "PointTransactionType" NOT NULL,
    "restaurantId" TEXT,
    "bookingId" TEXT,
    "orderId" TEXT,
    "voucherCode" TEXT,
    "discountDZD" INTEGER,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "point_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_slots" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "discountPercent" INTEGER NOT NULL,
    "maxCovers" INTEGER NOT NULL,
    "currentCovers" INTEGER NOT NULL DEFAULT 0,
    "appliesTo" "PromoScope" NOT NULL DEFAULT 'ALL_MENU',
    "selectedItemIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "label" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promo_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "discountType" "DiscountType" NOT NULL DEFAULT 'PERCENT',
    "discountValue" INTEGER NOT NULL,
    "minOrderDZD" INTEGER NOT NULL DEFAULT 0,
    "minTier" "LoyaltyTier",
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "validUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "realtime_events" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "realtime_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "reporterType" "ReportReporterType" NOT NULL,
    "category" "ReportCategory" NOT NULL DEFAULT 'OTHER',
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "reporterId" TEXT,
    "restaurantId" TEXT,
    "reporterName" TEXT NOT NULL,
    "reporterPhone" TEXT,
    "reporterEmail" TEXT,
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "adminNote" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation_tables" (
    "reservationId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reservation_tables_pkey" PRIMARY KEY ("reservationId","tableId")
);

-- CreateTable
CREATE TABLE "reservations" (
    "id" TEXT NOT NULL,
    "referenceNumber" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "userId" TEXT,
    "tableId" TEXT,
    "guestName" TEXT NOT NULL,
    "guestPhone" TEXT NOT NULL,
    "guestEmail" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "time" TEXT NOT NULL,
    "covers" INTEGER NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'PENDING',
    "specialRequests" TEXT,
    "billAmountDZD" INTEGER,
    "seatedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "guestAccessTokenHash" TEXT,
    "isBlindBooking" BOOLEAN NOT NULL DEFAULT false,
    "mysteryRewardClaimed" BOOLEAN NOT NULL DEFAULT false,
    "mysteryRewardLabel" TEXT,
    "endsAt" TIMESTAMP(3),
    "guestProfileId" TEXT,
    "promoDiscountPercent" INTEGER,
    "promoSlotId" TEXT,
    "requiresManualConfirm" BOOLEAN NOT NULL DEFAULT false,
    "reviewInviteSentAt" TIMESTAMP(3),
    "source" "ReservationSource" NOT NULL DEFAULT 'WEB',
    "startsAt" TIMESTAMP(3),
    "type" "ReservationType" NOT NULL DEFAULT 'ONLINE',

    CONSTRAINT "reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_closures" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,

    CONSTRAINT "restaurant_closures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_hours" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "lunchOpen" TEXT,
    "lunchClose" TEXT,
    "dinnerOpen" TEXT,
    "dinnerClose" TEXT,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "restaurant_hours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_members" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'STAFF',
    "canViewFinances" BOOLEAN NOT NULL DEFAULT false,
    "canManageMenu" BOOLEAN NOT NULL DEFAULT false,
    "canManagePhotos" BOOLEAN NOT NULL DEFAULT false,
    "canManageTables" BOOLEAN NOT NULL DEFAULT false,
    "canManageStaff" BOOLEAN NOT NULL DEFAULT false,
    "canOperatePOS" BOOLEAN NOT NULL DEFAULT true,
    "canOperateKDS" BOOLEAN NOT NULL DEFAULT true,
    "canProcessRefunds" BOOLEAN NOT NULL DEFAULT false,
    "canManageInventory" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pinCode" TEXT,

    CONSTRAINT "restaurant_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_photos" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "altText" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "type" "PhotoType" NOT NULL DEFAULT 'GALLERY',
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurant_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurants" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "descriptionFr" TEXT NOT NULL,
    "descriptionAr" TEXT,
    "address" TEXT NOT NULL,
    "communeId" INTEGER NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "priceRange" INTEGER NOT NULL DEFAULT 2,
    "status" "RestaurantStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "defaultCapacity" INTEGER NOT NULL DEFAULT 40,
    "minNoticeMinutes" INTEGER NOT NULL DEFAULT 30,
    "avgMealMinutes" INTEGER NOT NULL DEFAULT 90,
    "isAutoConfirm" BOOLEAN NOT NULL DEFAULT true,
    "neighborhood" TEXT,
    "requireBillAmountOnExit" BOOLEAN NOT NULL DEFAULT false,
    "isOnboarded" BOOLEAN NOT NULL DEFAULT false,
    "iftarModeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "iftarMenuDescription" TEXT,
    "iftarMenuPriceDZD" INTEGER,
    "iftarOffsetMinutes" INTEGER NOT NULL DEFAULT 3,
    "kioskEnabled" BOOLEAN NOT NULL DEFAULT false,
    "kioskToken" TEXT,
    "waitlistEnabled" BOOLEAN NOT NULL DEFAULT true,
    "ownerFullName" TEXT,
    "ownerNationalIdNumber" TEXT,
    "ownerPhone" TEXT,
    "legalBusinessName" TEXT,
    "tradeRegisterNumber" TEXT,
    "taxIdentificationNumber" TEXT,
    "idCardDocumentUrl" TEXT,
    "tradeRegisterDocumentUrl" TEXT,
    "rejectionReason" TEXT,
    "googlePlaceId" TEXT,
    "googleRating" DOUBLE PRECISION,
    "googleReviewsCount" INTEGER,
    "averageRating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviewsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "smartOverbookingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "smartOverbookingMaxPercent" INTEGER NOT NULL DEFAULT 10,
    "acceptsGoPoints" BOOLEAN NOT NULL DEFAULT true,
    "manualConfirmCoversThreshold" INTEGER NOT NULL DEFAULT 6,
    "manualConfirmRuleEnabled" BOOLEAN NOT NULL DEFAULT false,
    "manualConfirmScoreThreshold" INTEGER NOT NULL DEFAULT 60,
    "defaultPrepTimeMinutes" INTEGER NOT NULL DEFAULT 20,
    "hasClickAndCollect" BOOLEAN NOT NULL DEFAULT false,
    "isTakeawayPaused" BOOLEAN NOT NULL DEFAULT false,
    "requirePickupConfirmation" BOOLEAN NOT NULL DEFAULT false,
    "kdsUrgentMinutes" INTEGER NOT NULL DEFAULT 18,
    "kdsWarnMinutes" INTEGER NOT NULL DEFAULT 10,
    "requirePaymentType" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "restaurants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reservationId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "foodRating" INTEGER NOT NULL DEFAULT 5,
    "serviceRating" INTEGER NOT NULL DEFAULT 5,
    "ambianceRating" INTEGER NOT NULL DEFAULT 5,
    "priceQualityRating" INTEGER NOT NULL DEFAULT 5,
    "comment" TEXT NOT NULL,
    "photos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reply" TEXT,
    "restaurantReply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "status" "ReviewStatus" NOT NULL DEFAULT 'PUBLISHED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_aliases" (
    "id" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "targetQuery" TEXT NOT NULL,
    "hitCount" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "search_aliases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "secret_table_drops" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "availableDate" TIMESTAMP(3) NOT NULL,
    "timeSlot" TEXT NOT NULL,
    "guestsCount" INTEGER NOT NULL,
    "accessCode" TEXT,
    "isClaimed" BOOLEAN NOT NULL DEFAULT false,
    "claimedById" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "secret_table_drops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_slot_rules" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "slotIntervalMinutes" INTEGER NOT NULL DEFAULT 15,
    "defaultDurationMinutes" INTEGER NOT NULL DEFAULT 90,
    "largePartyDurationMinutes" INTEGER NOT NULL DEFAULT 120,
    "maxCoversPerSlot" INTEGER NOT NULL DEFAULT 40,
    "maxPartySizeOnline" INTEGER NOT NULL DEFAULT 8,
    "minLeadTimeMinutes" INTEGER NOT NULL DEFAULT 60,
    "isClosedManually" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_slot_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "orderId" TEXT,
    "delta" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_waste" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "costDZD" INTEGER NOT NULL DEFAULT 0,
    "recordedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_waste_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "table_orders" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "diningTableId" TEXT,
    "reservationId" TEXT,
    "customerId" TEXT,
    "orderType" "OrderType" NOT NULL DEFAULT 'DINE_IN',
    "status" "TableOrderStatus" NOT NULL DEFAULT 'OPEN',
    "note" TEXT,
    "deliveryAddress" TEXT,
    "deliveryPhone" TEXT,
    "clientMutationId" TEXT,
    "subtotalDZD" INTEGER NOT NULL DEFAULT 0,
    "discountDZD" INTEGER NOT NULL DEFAULT 0,
    "taxRateBps" INTEGER NOT NULL DEFAULT 0,
    "taxAmountDZD" INTEGER NOT NULL DEFAULT 0,
    "tipDZD" INTEGER NOT NULL DEFAULT 0,
    "totalAmountDZD" INTEGER NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMP(3),
    "billedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "goPointsDiscountDZD" INTEGER NOT NULL DEFAULT 0,
    "goPointsUsed" INTEGER NOT NULL DEFAULT 0,
    "guestNote" TEXT,
    "promoDiscountDZD" INTEGER NOT NULL DEFAULT 0,
    "promoDiscountPercent" INTEGER,
    "promoSlotId" TEXT,
    "source" "OrderSource" NOT NULL DEFAULT 'POS_WAITER',
    "customerName" TEXT,
    "customerPhone" TEXT,
    "isNoShow" BOOLEAN NOT NULL DEFAULT false,
    "pickupCode" TEXT,
    "pickupTime" TIMESTAMP(3),

    CONSTRAINT "table_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "table_sessions" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "customerId" TEXT,
    "status" "TableSessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "table_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_badges" (
    "id" TEXT NOT NULL,
    "passportId" TEXT NOT NULL,
    "badgeCode" TEXT NOT NULL,
    "awardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_passports" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "explorationRank" TEXT NOT NULL DEFAULT 'NOVICE',
    "stampsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_passports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "passwordHash" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
    "status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "globalPoints" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waitlist_entries" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "guestName" TEXT NOT NULL,
    "guestPhone" TEXT NOT NULL,
    "partySize" INTEGER NOT NULL DEFAULT 2,
    "status" "WaitlistStatus" NOT NULL DEFAULT 'WAITING',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifiedAt" TIMESTAMP(3),
    "seatedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "waitlist_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wilayas" (
    "code" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,

    CONSTRAINT "wilayas_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE INDEX "ai_improvement_reports_restaurantId_createdAt_idx" ON "ai_improvement_reports"("restaurantId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "ai_improvement_reports_scope_status_createdAt_idx" ON "ai_improvement_reports"("scope" ASC, "status" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "analytics_events_eventType_createdAt_idx" ON "analytics_events"("eventType" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "analytics_events_restaurantId_createdAt_idx" ON "analytics_events"("restaurantId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_action_createdAt_idx" ON "audit_logs"("action" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_resourceId_idx" ON "audit_logs"("resourceId" ASC);

-- CreateIndex
CREATE INDEX "bug_reports_reporterId_idx" ON "bug_reports"("reporterId" ASC);

-- CreateIndex
CREATE INDEX "bug_reports_status_createdAt_idx" ON "bug_reports"("status" ASC, "createdAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "curated_list_items_listId_restaurantId_key" ON "curated_list_items"("listId" ASC, "restaurantId" ASC);

-- CreateIndex
CREATE INDEX "curated_lists_userId_idx" ON "curated_lists"("userId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "customer_trust_phone_key" ON "customer_trust"("phone" ASC);

-- CreateIndex
CREATE INDEX "customers_guestProfileId_idx" ON "customers"("guestProfileId" ASC);

-- CreateIndex
CREATE INDEX "customers_restaurantId_idx" ON "customers"("restaurantId" ASC);

-- CreateIndex
CREATE INDEX "customers_restaurantId_lastVisitAt_idx" ON "customers"("restaurantId" ASC, "lastVisitAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "customers_restaurantId_phone_key" ON "customers"("restaurantId" ASC, "phone" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "daily_cash_registers_restaurantId_date_key" ON "daily_cash_registers"("restaurantId" ASC, "date" ASC);

-- CreateIndex
CREATE INDEX "dining_tables_areaId_idx" ON "dining_tables"("areaId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "dining_tables_qrToken_key" ON "dining_tables"("qrToken" ASC);

-- CreateIndex
CREATE INDEX "dining_tables_restaurantId_liveStatus_idx" ON "dining_tables"("restaurantId" ASC, "liveStatus" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "guest_profiles_phone_key" ON "guest_profiles"("phone" ASC);

-- CreateIndex
CREATE INDEX "guest_profiles_reliabilityScore_idx" ON "guest_profiles"("reliabilityScore" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "guest_profiles_userId_key" ON "guest_profiles"("userId" ASC);

-- CreateIndex
CREATE INDEX "ingredients_restaurantId_idx" ON "ingredients"("restaurantId" ASC);

-- CreateIndex
CREATE INDEX "loyalty_history_loyaltyPassId_idx" ON "loyalty_history"("loyaltyPassId" ASC);

-- CreateIndex
CREATE INDEX "loyalty_history_restaurantId_idx" ON "loyalty_history"("restaurantId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_passes_qrCodeToken_key" ON "loyalty_passes"("qrCodeToken" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_passes_userId_key" ON "loyalty_passes"("userId" ASC);

-- CreateIndex
CREATE INDEX "menu_categories_restaurantId_idx" ON "menu_categories"("restaurantId" ASC);

-- CreateIndex
CREATE INDEX "menu_item_variants_menuItemId_idx" ON "menu_item_variants"("menuItemId" ASC);

-- CreateIndex
CREATE INDEX "menu_items_categoryId_idx" ON "menu_items"("categoryId" ASC);

-- CreateIndex
CREATE INDEX "menu_items_station_idx" ON "menu_items"("station" ASC);

-- CreateIndex
CREATE INDEX "modifier_groups_restaurantId_idx" ON "modifier_groups"("restaurantId" ASC);

-- CreateIndex
CREATE INDEX "modifier_options_groupId_idx" ON "modifier_options"("groupId" ASC);

-- CreateIndex
CREATE INDEX "order_items_orderId_status_idx" ON "order_items"("orderId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "order_items_station_status_idx" ON "order_items"("station" ASC, "status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "order_payments_clientMutationId_key" ON "order_payments"("clientMutationId" ASC);

-- CreateIndex
CREATE INDEX "order_payments_orderId_idx" ON "order_payments"("orderId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug" ASC);

-- CreateIndex
CREATE INDEX "passport_stamps_passportId_idx" ON "passport_stamps"("passportId" ASC);

-- CreateIndex
CREATE INDEX "point_transactions_bookingId_idx" ON "point_transactions"("bookingId" ASC);

-- CreateIndex
CREATE INDEX "point_transactions_restaurantId_createdAt_idx" ON "point_transactions"("restaurantId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "point_transactions_userId_createdAt_idx" ON "point_transactions"("userId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "promo_slots_restaurantId_dayOfWeek_isActive_idx" ON "promo_slots"("restaurantId" ASC, "dayOfWeek" ASC, "isActive" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "promotions_restaurantId_code_key" ON "promotions"("restaurantId" ASC, "code" ASC);

-- CreateIndex
CREATE INDEX "promotions_restaurantId_isActive_idx" ON "promotions"("restaurantId" ASC, "isActive" ASC);

-- CreateIndex
CREATE INDEX "realtime_events_restaurantId_createdAt_idx" ON "realtime_events"("restaurantId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "reports_restaurantId_idx" ON "reports"("restaurantId" ASC);

-- CreateIndex
CREATE INDEX "reports_status_createdAt_idx" ON "reports"("status" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "reservation_tables_tableId_idx" ON "reservation_tables"("tableId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "reservations_guestAccessTokenHash_key" ON "reservations"("guestAccessTokenHash" ASC);

-- CreateIndex
CREATE INDEX "reservations_guestPhone_status_idx" ON "reservations"("guestPhone" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "reservations_guestProfileId_idx" ON "reservations"("guestProfileId" ASC);

-- CreateIndex
CREATE INDEX "reservations_promoSlotId_idx" ON "reservations"("promoSlotId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "reservations_referenceNumber_key" ON "reservations"("referenceNumber" ASC);

-- CreateIndex
CREATE INDEX "reservations_restaurantId_date_status_idx" ON "reservations"("restaurantId" ASC, "date" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "reservations_restaurantId_startsAt_endsAt_status_idx" ON "reservations"("restaurantId" ASC, "startsAt" ASC, "endsAt" ASC, "status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_hours_restaurantId_dayOfWeek_key" ON "restaurant_hours"("restaurantId" ASC, "dayOfWeek" ASC);

-- CreateIndex
CREATE INDEX "restaurant_members_restaurantId_idx" ON "restaurant_members"("restaurantId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_members_restaurantId_userId_key" ON "restaurant_members"("restaurantId" ASC, "userId" ASC);

-- CreateIndex
CREATE INDEX "restaurant_members_userId_idx" ON "restaurant_members"("userId" ASC);

-- CreateIndex
CREATE INDEX "restaurants_communeId_idx" ON "restaurants"("communeId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_kioskToken_key" ON "restaurants"("kioskToken" ASC);

-- CreateIndex
CREATE INDEX "restaurants_organizationId_idx" ON "restaurants"("organizationId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_slug_key" ON "restaurants"("slug" ASC);

-- CreateIndex
CREATE INDEX "restaurants_status_idx" ON "restaurants"("status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "reviews_reservationId_key" ON "reviews"("reservationId" ASC);

-- CreateIndex
CREATE INDEX "reviews_restaurantId_status_idx" ON "reviews"("restaurantId" ASC, "status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "search_aliases_alias_key" ON "search_aliases"("alias" ASC);

-- CreateIndex
CREATE INDEX "secret_table_drops_restaurantId_idx" ON "secret_table_drops"("restaurantId" ASC);

-- CreateIndex
CREATE INDEX "service_slot_rules_restaurantId_dayOfWeek_isClosedManually_idx" ON "service_slot_rules"("restaurantId" ASC, "dayOfWeek" ASC, "isClosedManually" ASC);

-- CreateIndex
CREATE INDEX "stock_movements_ingredientId_idx" ON "stock_movements"("ingredientId" ASC);

-- CreateIndex
CREATE INDEX "stock_movements_restaurantId_createdAt_idx" ON "stock_movements"("restaurantId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "stock_waste_ingredientId_idx" ON "stock_waste"("ingredientId" ASC);

-- CreateIndex
CREATE INDEX "stock_waste_restaurantId_createdAt_idx" ON "stock_waste"("restaurantId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "table_orders_clientMutationId_key" ON "table_orders"("clientMutationId" ASC);

-- CreateIndex
CREATE INDEX "table_orders_customerId_idx" ON "table_orders"("customerId" ASC);

-- CreateIndex
CREATE INDEX "table_orders_diningTableId_status_idx" ON "table_orders"("diningTableId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "table_orders_promoSlotId_idx" ON "table_orders"("promoSlotId" ASC);

-- CreateIndex
CREATE INDEX "table_orders_restaurantId_createdAt_idx" ON "table_orders"("restaurantId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "table_orders_restaurantId_status_idx" ON "table_orders"("restaurantId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "table_sessions_customerId_status_idx" ON "table_sessions"("customerId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "table_sessions_restaurantId_status_idx" ON "table_sessions"("restaurantId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "table_sessions_tableId_status_idx" ON "table_sessions"("tableId" ASC, "status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "user_badges_passportId_badgeCode_key" ON "user_badges"("passportId" ASC, "badgeCode" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "user_passports_userId_key" ON "user_passports"("userId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone" ASC);

-- CreateIndex
CREATE INDEX "waitlist_entries_restaurantId_status_createdAt_idx" ON "waitlist_entries"("restaurantId" ASC, "status" ASC, "createdAt" ASC);

-- AddForeignKey
ALTER TABLE "bug_reports" ADD CONSTRAINT "bug_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communes" ADD CONSTRAINT "communes_wilayaCode_fkey" FOREIGN KEY ("wilayaCode") REFERENCES "wilayas"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curated_list_items" ADD CONSTRAINT "curated_list_items_listId_fkey" FOREIGN KEY ("listId") REFERENCES "curated_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curated_list_items" ADD CONSTRAINT "curated_list_items_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curated_lists" ADD CONSTRAINT "curated_lists_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_guestProfileId_fkey" FOREIGN KEY ("guestProfileId") REFERENCES "guest_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_cash_registers" ADD CONSTRAINT "daily_cash_registers_closedByUserId_fkey" FOREIGN KEY ("closedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_cash_registers" ADD CONSTRAINT "daily_cash_registers_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dining_areas" ADD CONSTRAINT "dining_areas_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dining_tables" ADD CONSTRAINT "dining_tables_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "dining_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dining_tables" ADD CONSTRAINT "dining_tables_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_profiles" ADD CONSTRAINT "guest_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_history" ADD CONSTRAINT "loyalty_history_loyaltyPassId_fkey" FOREIGN KEY ("loyaltyPassId") REFERENCES "loyalty_passes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_history" ADD CONSTRAINT "loyalty_history_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_passes" ADD CONSTRAINT "loyalty_passes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_ingredients" ADD CONSTRAINT "menu_item_ingredients_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_ingredients" ADD CONSTRAINT "menu_item_ingredients_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_modifier_groups" ADD CONSTRAINT "menu_item_modifier_groups_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_modifier_groups" ADD CONSTRAINT "menu_item_modifier_groups_modifierGroupId_fkey" FOREIGN KEY ("modifierGroupId") REFERENCES "modifier_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_variants" ADD CONSTRAINT "menu_item_variants_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "menu_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modifier_groups" ADD CONSTRAINT "modifier_groups_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modifier_options" ADD CONSTRAINT "modifier_options_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "modifier_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "table_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "table_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passport_stamps" ADD CONSTRAINT "passport_stamps_passportId_fkey" FOREIGN KEY ("passportId") REFERENCES "user_passports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "reservations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "table_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_slots" ADD CONSTRAINT "promo_slots_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "realtime_events" ADD CONSTRAINT "realtime_events_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_tables" ADD CONSTRAINT "reservation_tables_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_tables" ADD CONSTRAINT "reservation_tables_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "dining_tables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_guestProfileId_fkey" FOREIGN KEY ("guestProfileId") REFERENCES "guest_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_promoSlotId_fkey" FOREIGN KEY ("promoSlotId") REFERENCES "promo_slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "dining_tables"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_closures" ADD CONSTRAINT "restaurant_closures_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_hours" ADD CONSTRAINT "restaurant_hours_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_members" ADD CONSTRAINT "restaurant_members_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_members" ADD CONSTRAINT "restaurant_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_photos" ADD CONSTRAINT "restaurant_photos_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_communeId_fkey" FOREIGN KEY ("communeId") REFERENCES "communes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "secret_table_drops" ADD CONSTRAINT "secret_table_drops_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_slot_rules" ADD CONSTRAINT "service_slot_rules_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_waste" ADD CONSTRAINT "stock_waste_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_waste" ADD CONSTRAINT "stock_waste_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_orders" ADD CONSTRAINT "table_orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_orders" ADD CONSTRAINT "table_orders_diningTableId_fkey" FOREIGN KEY ("diningTableId") REFERENCES "dining_tables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_orders" ADD CONSTRAINT "table_orders_promoSlotId_fkey" FOREIGN KEY ("promoSlotId") REFERENCES "promo_slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_orders" ADD CONSTRAINT "table_orders_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_orders" ADD CONSTRAINT "table_orders_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_sessions" ADD CONSTRAINT "table_sessions_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_sessions" ADD CONSTRAINT "table_sessions_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_sessions" ADD CONSTRAINT "table_sessions_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "dining_tables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_passportId_fkey" FOREIGN KEY ("passportId") REFERENCES "user_passports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_passports" ADD CONSTRAINT "user_passports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

