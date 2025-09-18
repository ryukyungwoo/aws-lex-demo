import {
  LexModelsV2Client,
  CreateIntentCommand,
  CreateSlotCommand,
  UpdateIntentCommand,
  DescribeIntentCommand
} from "@aws-sdk/client-lex-models-v2";
import dotenv from 'dotenv';

dotenv.config();

const lexModelsClient = new LexModelsV2Client({ region: process.env.AWS_REGION || "us-east-1" });
const LOCALE_ID = process.env.LEX_LOCALE_ID || "ko_KR";

async function createIntent(botId, slotTypeIds) {
  if (!botId || !slotTypeIds) {
    console.error("❌ Bot ID와 슬롯 타입 ID들이 필요합니다.");
    process.exit(1);
  }

  const { drinkTypeSlotTypeId, drinkSizeSlotTypeId } = slotTypeIds;

  console.log("인텐트 생성 시작...");

  try {
    // 1. 인텐트 생성
    const res = await lexModelsClient.send(
      new CreateIntentCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        intentName: "OrderDrink",
        description: "음료 주문 인텐트",
        sampleUtterances: [
          { utterance: "{drinkType} {drinkSize} 사이즈로 {quantity}개 주문할게요" },
          { utterance: "{drinkType} {drinkSize}로 주세요" },
          { utterance: "{drinkType} 하나 주문하고 싶어요" },
          { utterance: "{drinkSize} {drinkType} {quantity}잔 부탁드려요" },
          { utterance: "{drinkType} 주문할게요" },
          { utterance: "{drinkType} {quantity}개 주세요" },
        ],
        intentConfirmationSetting: {
          promptSpecification: {
            maxRetries: 2,
            messageGroups: [
              {
                message: {
                  plainTextMessage: {
                    value: "{drinkType} {drinkSize} 사이즈 {quantity}개 주문하시는 게 맞나요?",
                  },
                },
              },
            ],
          },
          declinationResponse: {
            messageGroups: [
              {
                message: {
                  plainTextMessage: { value: "주문이 취소되었습니다. 다시 주문해주세요." },
                },
              },
            ],
          },
        },
        intentClosingSetting: { 
          closingResponse: {
            messageGroups: [
              {
                message: {
                  plainTextMessage: {
                    value: "주문이 완료되었습니다! {drinkType} {drinkSize} 사이즈 {quantity}개를 준비해드리겠습니다.",
                  },
                },
              },
            ],
          },
        },
      })
    );

    const orderIntentId = res.intentId;
    console.log(`✅ OrderDrink 인텐트 생성 완료: ${orderIntentId}`);

    // 2. 슬롯들 생성
    console.log("인텐트 슬롯 생성 시작...");

    // drinkType 슬롯
    const drinkTypeRes = await lexModelsClient.send(
      new CreateSlotCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        intentId: orderIntentId,
        slotName: "drinkType",
        slotTypeId: drinkTypeSlotTypeId,
        valueElicitationSetting: {
          slotConstraint: "Required",
          promptSpecification: {
            maxRetries: 2,
            messageGroups: [
              {
                message: {
                  plainTextMessage: {
                    value: "어떤 음료를 주문하시겠어요? (아메리카노, 라떼, 카푸치노, 프라푸치노)",
                  },
                },
              },
            ],
          },
        },
      })
    );

    const drinkTypeSlotId = drinkTypeRes.slotId;
    console.log(`✅ drinkType 슬롯 생성 완료: ${drinkTypeSlotId}`);

    // drinkSize 슬롯
    const drinkSizeRes = await lexModelsClient.send(
      new CreateSlotCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        intentId: orderIntentId,
        slotName: "drinkSize",
        slotTypeId: drinkSizeSlotTypeId,
        valueElicitationSetting: {
          slotConstraint: "Required",
          promptSpecification: {
            maxRetries: 2,
            messageGroups: [
              {
                message: {
                  plainTextMessage: { value: "사이즈는 어떻게 하시겠어요? (톨, 그란데, 벤티)" },
                },
              },
            ],
          },
        },
      })
    );

    const drinkSizeSlotId = drinkSizeRes.slotId;
    console.log(`✅ drinkSize 슬롯 생성 완료: ${drinkSizeSlotId}`);

    // quantity 슬롯 (빌트인 타입)
    const quantityRes = await lexModelsClient.send(
      new CreateSlotCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        intentId: orderIntentId,
        slotName: "quantity",
        slotTypeId: "AMAZON.Number",
        valueElicitationSetting: {
          slotConstraint: "Required",
          promptSpecification: {
            maxRetries: 2,
            messageGroups: [
              {
                message: {
                  plainTextMessage: { value: "몇 개 주문하시겠어요?" },
                },
              },
            ],
          },
        },
      })
    );

    const quantitySlotId = quantityRes.slotId;
    console.log(`✅ quantity 슬롯 생성 완료: ${quantitySlotId}`);

    // 3. 슬롯 우선순위 설정
    console.log("슬롯 우선순위 설정 중...");
    const current = await lexModelsClient.send(
      new DescribeIntentCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        intentId: orderIntentId,
      })
    );

    await lexModelsClient.send(
      new UpdateIntentCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        intentId: orderIntentId,
        intentName: current.intentName,
        description: current.description,
        sampleUtterances: current.sampleUtterances,
        dialogCodeHook: current.dialogCodeHook,
        fulfillmentCodeHook: current.fulfillmentCodeHook,
        intentClosingSetting: current.intentClosingSetting,
        intentConfirmationSetting: current.intentConfirmationSetting,
        slotPriorities: [
          { priority: 1, slotId: drinkTypeSlotId },
          { priority: 2, slotId: drinkSizeSlotId },
          { priority: 3, slotId: quantitySlotId },
        ],
      })
    );

    console.log("✅ 슬롯 우선순위 설정 완료");

    const result = {
      orderIntentId,
      drinkTypeSlotId,
      drinkSizeSlotId,
      quantitySlotId
    };

    console.log("인텐트 및 슬롯 생성 완료:", result);
    return result;

  } catch (error) {
    console.error("인텐트 생성 중 오류 발생:", error);
    throw error;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const botId = process.argv[2];
  const drinkTypeSlotTypeId = process.argv[3];
  const drinkSizeSlotTypeId = process.argv[4];

  if (!botId || !drinkTypeSlotTypeId || !drinkSizeSlotTypeId) {
    console.error("사용법: node create_intent.js <BOT_ID> <DRINK_TYPE_SLOT_TYPE_ID> <DRINK_SIZE_SLOT_TYPE_ID>");
    process.exit(1);
  }

  createIntent(botId, { drinkTypeSlotTypeId, drinkSizeSlotTypeId }).catch(console.error);
}

export { createIntent };