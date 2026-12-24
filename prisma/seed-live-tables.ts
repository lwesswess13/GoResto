import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60_000);
}

async function main() {
  // 1. Récupérer le premier Restaurant avec ses menuCategories + items et tables
  const restaurant = await prisma.restaurant.findFirst({
    include: {
      menuCategories: {
        orderBy: { sortOrder: "asc" },
        include: {
          items: {
            where: { isAvailable: true },
            orderBy: { priceDZD: "asc" },
          },
        },
      },
      tables: {
        orderBy: { name: "asc" },
      },
    },
  });

  if (!restaurant) {
    throw new Error(
      "Aucun restaurant trouvé en base. Veuillez exécuter le seed principal avant seed-live-tables.ts."
    );
  }

  const allMenuItems = restaurant.menuCategories.flatMap((c) => c.items);
  if (allMenuItems.length < 2) {
    throw new Error(
      `Le restaurant "${restaurant.name}" doit avoir au moins 2 plats disponibles pour simuler T4.`
    );
  }

  const dish1 = allMenuItems[0];
  const dish2 = allMenuItems[1] ?? allMenuItems[0];

  console.log(`🏪 Restaurant sélectionné : ${restaurant.name} (${restaurant.id})`);

  // 2. Upsert Customer de test
  const customer = await prisma.customer.upsert({
    where: {
      restaurantId_phone: {
        restaurantId: restaurant.id,
        phone: "0550123456",
      },
    },
    create: {
      restaurantId: restaurant.id,
      phone: "0550123456",
      fullName: "Amine Test",
      totalVisits: 4,
    },
    update: {
      fullName: "Amine Test",
      totalVisits: 4,
    },
  });
  console.log(`👤 Client test prêt : ${customer.fullName} (${customer.phone})`);

  // 3. Upsert Promotion active RUSH15
  const promo = await prisma.promotion.upsert({
    where: {
      restaurantId_code: {
        restaurantId: restaurant.id,
        code: "RUSH15",
      },
    },
    create: {
      restaurantId: restaurant.id,
      code: "RUSH15",
      name: "Remise Rush -15%",
      discountType: "PERCENT",
      discountValue: 15,
      minOrderDZD: 2500,
      isActive: true,
    },
    update: {
      name: "Remise Rush -15%",
      discountType: "PERCENT",
      discountValue: 15,
      minOrderDZD: 2500,
      isActive: true,
    },
  });
  console.log(`🏷️ Promotion prête : ${promo.code} (${promo.name})`);

  // 4. Configurer les 4 DiningTable T1..T4
  const configs = [
    { name: "T1", qrToken: "demo-qr-t1", pin: "1111", waitMin: 2, hasOrder: false },
    { name: "T2", qrToken: "demo-qr-t2", pin: "2222", waitMin: 7, hasOrder: false },
    { name: "T3", qrToken: "demo-qr-t3", pin: "3333", waitMin: 14, hasOrder: false },
    { name: "T4", qrToken: "demo-qr-t4", pin: "4444", waitMin: 18, hasOrder: true },
  ];

  for (const cfg of configs) {
    const existingByToken = await prisma.diningTable.findUnique({
      where: { qrToken: cfg.qrToken },
    });
    const existingByName =
      existingByToken ??
      restaurant.tables.find((t) => t.name === cfg.name) ??
      null;

    const table = existingByName
      ? await prisma.diningTable.update({
          where: { id: existingByName.id },
          data: {
            name: cfg.name,
            qrToken: cfg.qrToken,
            activeSessionPin: cfg.pin,
            liveStatus: "OCCUPIED",
            isActive: true,
          },
        })
      : await prisma.diningTable.create({
          data: {
            restaurantId: restaurant.id,
            name: cfg.name,
            minCovers: 1,
            maxCovers: 4,
            qrToken: cfg.qrToken,
            activeSessionPin: cfg.pin,
            liveStatus: "OCCUPIED",
            isActive: true,
          },
        });

    // 5. Fermer les anciennes TableSession ACTIVE sur cette table
    await prisma.tableSession.updateMany({
      where: { tableId: table.id, status: "ACTIVE" },
      data: { status: "COMPLETED", endedAt: new Date() },
    });

    await prisma.tableSession.create({
      data: {
        restaurantId: restaurant.id,
        tableId: table.id,
        customerId: customer.id,
        status: "ACTIVE",
        startedAt: minutesAgo(cfg.waitMin),
      },
    });

    if (!cfg.hasOrder) {
      // 6. Pour T1, T2, T3 : supprimer les éventuelles TableOrder DRAFT ou OPEN (et demo actives)
      await prisma.tableOrder.deleteMany({
        where: {
          restaurantId: restaurant.id,
          diningTableId: table.id,
          status: { in: ["DRAFT", "OPEN"] },
        },
      });
      console.log(
        `✅ ${cfg.name} (${cfg.qrToken}, PIN ${cfg.pin}) → OCCUPIED · attente ${cfg.waitMin} min · sans commande`
      );
    } else {
      // Nettoyer d'éventuelles commandes de démo précédentes sur T4 pour idempotence
      await prisma.tableOrder.deleteMany({
        where: {
          restaurantId: restaurant.id,
          diningTableId: table.id,
          status: { in: ["DRAFT", "OPEN", "IN_PREPARATION"] },
        },
      });

      const subtotal = dish1.priceDZD + dish2.priceDZD;
      await prisma.tableOrder.create({
        data: {
          restaurantId: restaurant.id,
          diningTableId: table.id,
          customerId: customer.id,
          orderType: "DINE_IN",
          source: "QR_GUEST",
          status: "IN_PREPARATION",
          submittedAt: minutesAgo(12),
          subtotalDZD: subtotal,
          totalAmountDZD: subtotal,
          items: {
            create: [
              {
                menuItemId: dish1.id,
                station: dish1.station,
                quantity: 1,
                unitPriceDZD: dish1.priceDZD,
                totalPriceDZD: dish1.priceDZD,
                status: "COOKING",
                startedAt: minutesAgo(10),
              },
              {
                menuItemId: dish2.id,
                station: dish2.station,
                quantity: 1,
                unitPriceDZD: dish2.priceDZD,
                totalPriceDZD: dish2.priceDZD,
                status: "READY",
                startedAt: minutesAgo(11),
                readyAt: minutesAgo(2),
              },
            ],
          },
        },
      });
      console.log(
        `✅ ${cfg.name} (${cfg.qrToken}, PIN ${cfg.pin}) → OCCUPIED · session 18 min · commande IN_PREPARATION (1 COOKING, 1 READY)`
      );
    }
  }

  console.log("\n🎉 Les 4 tables live (T1..T4) sont prêtes en base !");
}

main()
  .catch((err) => {
    console.error("❌ Erreur seed-live-tables:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
