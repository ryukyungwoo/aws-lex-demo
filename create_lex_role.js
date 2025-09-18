import { IAMClient, CreateRoleCommand, AttachRolePolicyCommand } from "@aws-sdk/client-iam";
import dotenv from 'dotenv';

dotenv.config();

const iamClient = new IAMClient({ region: process.env.AWS_REGION || "us-east-1" });

const ROLE_NAME = "sesac-rkw-lex-service-role";

// Lex 서비스 신뢰 정책
const trustPolicy = {
  Version: "2012-10-17",
  Statement: [{
    Effect: "Allow",
    Principal: { Service: "lexv2.amazonaws.com" },
    Action: "sts:AssumeRole"
  }]
};

// IAM 역할 생성
const createRoleCommand = new CreateRoleCommand({
  RoleName: ROLE_NAME,
  AssumeRolePolicyDocument: JSON.stringify(trustPolicy),
  Description: "Lex v2 서비스 역할"
});

try {
  const { Role } = await iamClient.send(createRoleCommand);
  console.log(`Lex 서비스 역할 생성 완료: ${Role.Arn}`);

  // Lex 서비스 정책 연결
  await iamClient.send(new AttachRolePolicyCommand({
    RoleName: ROLE_NAME,
    PolicyArn: "arn:aws:iam::aws:policy/AmazonLexFullAccess"
  }));

  console.log("Lex 서비스 정책 연결 완료");
  console.log(`역할 ARN: ${Role.Arn}`);

} catch (error) {
  if (error.name === 'EntityAlreadyExistsException') {
    console.log(`역할이 이미 존재합니다: ${ROLE_NAME}`);
    // 기존 역할의 ARN을 가져와서 출력
    console.log(`역할 ARN: arn:aws:iam::${await getAccountId()}:role/${ROLE_NAME}`);
  } else {
    console.error("IAM 역할 생성 중 오류 발생:", error);
    throw error;
  }
}

// 계정 ID 가져오기 (간단한 방법)
async function getAccountId() {
  try {
    const { STSClient, GetCallerIdentityCommand } = await import("@aws-sdk/client-sts");
    const stsClient = new STSClient({ region: process.env.AWS_REGION || "us-east-1" });
    const { Account } = await stsClient.send(new GetCallerIdentityCommand({}));
    return Account;
  } catch {
    return "ACCOUNT_ID"; // fallback
  }
}