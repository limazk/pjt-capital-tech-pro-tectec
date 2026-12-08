import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { validCheckoutInput, validWebhookSignature, testCheckoutConfigured } from "../lib/checkout.ts";
test("aceita quantidade inteira", () => assert.equal(validCheckoutInput({productId:"carregador-le-407",quantity:1}),true));
test("rejeita tipos e quantidades inválidos", () => {
  for (const quantity of [0,-1,1.5,"2",true,null,NaN,Infinity,21]) assert.equal(validCheckoutInput({productId:"carregador-le-407",quantity}),false);
  for (const productId of [null,42,"","../x"]) assert.equal(validCheckoutInput({productId,quantity:1}),false);
  assert.equal(validCheckoutInput(null),false);
});
test("valida HMAC e rejeita alterações", () => {
  const id="123", requestId="abc-123", ts="1234567890", secret="test-secret";
  const v1=createHmac("sha256",secret).update(`id:${id};request-id:${requestId};ts:${ts};`).digest("hex");
  const signature=`ts=${ts},v1=${v1}`;
  assert.equal(validWebhookSignature(id,requestId,signature,secret),true);
  assert.equal(validWebhookSignature("124",requestId,signature,secret),false);
  assert.equal(validWebhookSignature(id,"other",signature,secret),false);
  assert.equal(validWebhookSignature(id,requestId,signature,"wrong"),false);
  assert.equal(validWebhookSignature(id,requestId,"",secret),false);
  assert.equal(validWebhookSignature(id,requestId,signature+",ts=1",secret),false);
});
test("bloqueia token de produção e exige ativação explícita", () => {
  const oldFlag=process.env.MP_TEST_CHECKOUT_ENABLED, oldToken=process.env.MP_ACCESS_TOKEN;
  try {
    process.env.MP_TEST_CHECKOUT_ENABLED="true"; process.env.MP_ACCESS_TOKEN="APP_USR-fake"; assert.equal(testCheckoutConfigured(),false);
    process.env.MP_ACCESS_TOKEN="TEST-fake"; assert.equal(testCheckoutConfigured(),true);
    process.env.MP_TEST_CHECKOUT_ENABLED="false"; assert.equal(testCheckoutConfigured(),false);
  } finally {
    if(oldFlag===undefined) delete process.env.MP_TEST_CHECKOUT_ENABLED; else process.env.MP_TEST_CHECKOUT_ENABLED=oldFlag;
    if(oldToken===undefined) delete process.env.MP_ACCESS_TOKEN; else process.env.MP_ACCESS_TOKEN=oldToken;
  }
});
