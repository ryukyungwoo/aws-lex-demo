import { LexModelsV2Client, CreateSlotTypeCommand } from "@aws-sdk/client-lex-models-v2";
import dotenv from 'dotenv';

dotenv.config();

const lexModelsClient = new LexModelsV2Client({ region: process.env.AWS_REGION || "us-east-1" });
const LOCALE_ID = process.env.LEX_LOCALE_ID || "ko_KR";

async function createSlotTypes(botId) {
  if (!botId) {
    console.error("❌ Bot ID가 필요합니다.");
    process.exit(1);
  }

  console.log("슬롯 타입 생성 시작...");

  try {
    // DrinkType 슬롯 타입 생성
    const drinkTypeRes = await lexModelsClient.send(
      new CreateSlotTypeCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        slotTypeName: "DrinkType",
        description: "음료 종류",
        slotTypeValues: [
          { sampleValue: { value: "아메리카노" }, synonyms: [{ value: "아메" }] },
          { sampleValue: { value: "라떼" }, synonyms: [{ value: "카페라떼" }] },
          { sampleValue: { value: "카푸치노" }, synonyms: [{ value: "카푸" }] },
          { sampleValue: { value: "프라푸치노" }, synonyms: [{ value: "프라페" }] },
        ],
        valueSelectionSetting: { resolutionStrategy: "TopResolution" },
      })
    );

    const drinkTypeSlotTypeId = drinkTypeRes.slotTypeId;
    console.log(`✅ DrinkType 슬롯 타입 생성 완료: ${drinkTypeSlotTypeId}`);

    // DrinkSize 슬롯 타입 생성
    const drinkSizeRes = await lexModelsClient.send(
      new CreateSlotTypeCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        slotTypeName: "DrinkSize",
        description: "음료 사이즈",
        slotTypeValues: [
          { sampleValue: { value: "톨" }, synonyms: [{ value: "small" }, { value: "작은사이즈" }] },
          { sampleValue: { value: "그란데" }, synonyms: [{ value: "medium" }, { value: "중간사이즈" }] },
          { sampleValue: { value: "벤티" }, synonyms: [{ value: "large" }, { value: "큰사이즈" }] },
        ],
        valueSelectionSetting: { resolutionStrategy: "TopResolution" },
      })
    );

    const drinkSizeSlotTypeId = drinkSizeRes.slotTypeId;
    console.log(`✅ DrinkSize 슬롯 타입 생성 완료: ${drinkSizeSlotTypeId}`);

    const result = {
      drinkTypeSlotTypeId,
      drinkSizeSlotTypeId
    };

    console.log("슬롯 타입 생성 완료:", result);
    return result;

  } catch (error) {
    console.error("슬롯 타입 생성 중 오류 발생:", error);
    throw error;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const botId = process.argv[2];
  if (!botId) {
    console.error("사용법: node create_slot_types.js <BOT_ID>");
    process.exit(1);
  }
  createSlotTypes(botId).catch(console.error);
}

export { createSlotTypes };