-- CreateTable
CREATE TABLE "IndicatorOverride" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "indicator_id" INTEGER NOT NULL,
    "title" TEXT,
    "value" REAL,
    "unit" TEXT,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "IndicatorSeries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "indicator_id" INTEGER NOT NULL,
    "period_label" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "IndicatorOverride_indicator_id_key" ON "IndicatorOverride"("indicator_id");

-- CreateIndex
CREATE UNIQUE INDEX "IndicatorSeries_indicator_id_period_label_key" ON "IndicatorSeries"("indicator_id", "period_label");
