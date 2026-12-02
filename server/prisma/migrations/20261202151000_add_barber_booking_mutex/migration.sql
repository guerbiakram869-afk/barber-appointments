-- CreateTable
CREATE TABLE "BarberBookingMutex" (
    "barberId" TEXT NOT NULL PRIMARY KEY,
    "revision" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "BarberBookingMutex_barberId_fkey" FOREIGN KEY ("barberId") REFERENCES "Barber" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
