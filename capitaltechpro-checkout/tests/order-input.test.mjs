import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {validUuid,sandboxUrl} from "../lib/order-input.ts";
test("identificadores são UUID v4",()=>{assert.equal(validUuid(randomUUID()),true);for(const v of [null,1,"abc","00000000-0000-0000-0000-000000000000"]) assert.equal(validUuid(v),false);});
test("somente URLs HTTPS permitidas",()=>{assert.equal(sandboxUrl("https://sandbox.mercadopago.com/checkout"),"https://sandbox.mercadopago.com/checkout");for(const v of [undefined,"http://sandbox.mercadopago.com","https://sandbox.mercadopago.com.evil.test","https://evil.test","https://user@sandbox.mercadopago.com","https://sandbox.mercadopago.com:444"])assert.throws(()=>sandboxUrl(v));});
