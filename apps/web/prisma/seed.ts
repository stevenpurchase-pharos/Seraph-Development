import bcrypt from "bcryptjs";

import { PrismaClient } from "@prisma/client";

import { defaultResponsibilitiesForRole } from "../src/lib/building-access";



const prisma = new PrismaClient();



async function syncAssignment(

  userId: string,

  buildingId: string,

  role: Parameters<typeof defaultResponsibilitiesForRole>[0],

  jobTitle?: string

) {

  const defaults = defaultResponsibilitiesForRole(role);

  await prisma.buildingAssignment.upsert({

    where: { userId_buildingId: { userId, buildingId } },

    create: {

      userId,

      buildingId,

      canPerformTesting: defaults.canPerformTesting,

      canMonitorTesting: defaults.canMonitorTesting,

      jobTitle: jobTitle ?? null,

    },

    update: {

      canPerformTesting: defaults.canPerformTesting,

      canMonitorTesting: defaults.canMonitorTesting,

      ...(jobTitle ? { jobTitle } : {}),

    },

  });

}



async function main() {

  const passwordHash = await bcrypt.hash("demo1234", 12);



  const org = await prisma.organization.upsert({

    where: { id: "demo-org" },

    update: {},

    create: {

      id: "demo-org",

      name: "Pharos Property Management",

    },

  });



  const admin = await prisma.user.upsert({

    where: { email: "admin@pharos.demo" },

    update: {},

    create: {

      email: "admin@pharos.demo",

      passwordHash,

      name: "Sarah Mitchell",

      role: "admin",

      organizationId: org.id,

    },

  });



  const lineManager = await prisma.user.upsert({

    where: { email: "linemanager@pharos.demo" },

    update: { role: "line_manager" },

    create: {

      email: "linemanager@pharos.demo",

      passwordHash,

      name: "Emma Richardson",

      role: "line_manager",

      organizationId: org.id,

    },

  });



  await prisma.user.upsert({

    where: { email: "senior@pharos.demo" },

    update: { lineManagerId: null },

    create: {

      email: "senior@pharos.demo",

      passwordHash,

      name: "Legacy Senior Staff",

      role: "senior_staff",

      organizationId: org.id,

    },

  });



  const inspector = await prisma.user.upsert({

    where: { email: "inspector@pharos.demo" },

    update: {},

    create: {

      email: "inspector@pharos.demo",

      passwordHash,

      name: "James Cooper",

      role: "inspector",

      organizationId: org.id,

    },

  });



  const auditor = await prisma.user.upsert({

    where: { email: "auditor@pharos.demo" },

    update: {},

    create: {

      email: "auditor@pharos.demo",

      passwordHash,

      name: "Building Safety Regulator (Demo)",

      role: "third_party",

      organizationId: org.id,

    },

  });



  const blockManagerEngland = await prisma.user.upsert({

    where: { email: "manager.riverside@pharos.demo" },

    update: { lineManagerId: lineManager.id },

    create: {

      email: "manager.riverside@pharos.demo",

      passwordHash,

      name: "David Thompson",

      role: "block_manager",

      organizationId: org.id,

      lineManagerId: lineManager.id,

    },

  });



  const blockManagerWales = await prisma.user.upsert({

    where: { email: "manager.cardiff@pharos.demo" },

    update: { lineManagerId: lineManager.id },

    create: {

      email: "manager.cardiff@pharos.demo",

      passwordHash,

      name: "Rhys Williams",

      role: "block_manager",

      organizationId: org.id,

      lineManagerId: lineManager.id,

    },

  });



  const assistantEngland = await prisma.user.upsert({

    where: { email: "assistant.riverside@pharos.demo" },

    update: { lineManagerId: lineManager.id },

    create: {

      email: "assistant.riverside@pharos.demo",

      passwordHash,

      name: "Lisa Chen",

      role: "block_management_assistant",

      organizationId: org.id,

      lineManagerId: lineManager.id,

    },

  });



  const assistantWales = await prisma.user.upsert({

    where: { email: "assistant.cardiff@pharos.demo" },

    update: { lineManagerId: lineManager.id },

    create: {

      email: "assistant.cardiff@pharos.demo",

      passwordHash,

      name: "Angharad Jones",

      role: "block_management_assistant",

      organizationId: org.id,

      lineManagerId: lineManager.id,

    },

  });



  const concierge = await prisma.user.upsert({

    where: { email: "concierge@pharos.demo" },

    update: {},

    create: {

      email: "concierge@pharos.demo",

      passwordHash,

      name: "Marcus Webb",

      role: "onsite_staff",

      jobTitle: "Concierge",

      organizationId: org.id,

      lineManagerId: lineManager.id,

    },

  });



  const buildingEngland = await prisma.building.upsert({

    where: { id: "demo-building-eng" },

    update: {

      blockManagerId: blockManagerEngland.id,

      blockManagementAssistantId: assistantEngland.id,

      primaryTestingMode: "mixed",

    },

    create: {

      id: "demo-building-eng",

      name: "Riverside House",

      addressLine1: "42 Thames Street",

      city: "London",

      postcode: "SE1 9GF",

      country: "England",

      jurisdiction: "england",

      organizationId: org.id,

      blockManagerId: blockManagerEngland.id,

      blockManagementAssistantId: assistantEngland.id,

      primaryTestingMode: "mixed",

    },

  });



  const buildingWales = await prisma.building.upsert({

    where: { id: "demo-building-wales" },

    update: {

      blockManagerId: blockManagerWales.id,

      blockManagementAssistantId: assistantWales.id,

      primaryTestingMode: "third_party",

    },

    create: {

      id: "demo-building-wales",

      name: "Cardiff Bay Apartments",

      addressLine1: "15 Harbour Drive",

      city: "Cardiff",

      postcode: "CF10 4PA",

      country: "Wales",

      jurisdiction: "wales",

      organizationId: org.id,

      blockManagerId: blockManagerWales.id,

      blockManagementAssistantId: assistantWales.id,

      primaryTestingMode: "third_party",

    },

  });



  await syncAssignment(blockManagerEngland.id, buildingEngland.id, "block_manager");

  await syncAssignment(assistantEngland.id, buildingEngland.id, "block_management_assistant");

  await syncAssignment(blockManagerWales.id, buildingWales.id, "block_manager");

  await syncAssignment(assistantWales.id, buildingWales.id, "block_management_assistant");

  await syncAssignment(inspector.id, buildingEngland.id, "inspector");

  await syncAssignment(auditor.id, buildingWales.id, "third_party");

  await syncAssignment(concierge.id, buildingEngland.id, "onsite_staff", "Concierge");



  const doors = [

    {

      id: "door-eng-1",

      doorRef: "FD-GF-01",

      buildingId: buildingEngland.id,

      locationDescription: "Ground floor lobby — main entrance",

      identificationMethod: "qr_code" as const,

      qrCode: "PHAROS-FD-GF-01-ENG",

    },

    {

      id: "door-eng-2",

      doorRef: "FD-1-02",

      buildingId: buildingEngland.id,

      locationDescription: "First floor corridor — stairwell A",

      identificationMethod: "rfid_nfc" as const,

      rfidTag: "NFC-ENG-1-02",

    },

    {

      id: "door-wales-1",

      doorRef: "FD-GF-01",

      buildingId: buildingWales.id,

      locationDescription: "Ground floor — main communal entrance",

      identificationMethod: "qr_code" as const,

      qrCode: "PHAROS-FD-GF-01-WLS",

    },

  ];



  for (const door of doors) {

    await prisma.fireDoor.upsert({

      where: { id: door.id },

      update: {},

      create: door,

    });

  }



  console.log("Seed complete.");

  console.log("Demo accounts (password: demo1234):");

  console.log("  admin@pharos.demo — Administrator (all buildings)");

  console.log("  linemanager@pharos.demo — Line Manager (team buildings)");

  console.log("  inspector@pharos.demo — Inspector (Riverside House only)");

  console.log("  concierge@pharos.demo — Onsite Concierge (Riverside House)");

  console.log("  auditor@pharos.demo — Third Party (Cardiff Bay only)");

  console.log("  manager.riverside@pharos.demo — Block Manager (Riverside House)");

  console.log("  manager.cardiff@pharos.demo — Block Manager (Cardiff Bay)");

  console.log(`Admin user ID: ${admin.id}`);

}



main()

  .catch(console.error)

  .finally(() => prisma.$disconnect());

