import test from "node:test";
import assert from "node:assert/strict";
import {couponCode,attribution,tiktokProfile,siteOrigin,discountedTotal} from "../lib/marketing.ts";
test("coupon normalization",()=>{assert.equal(couponCode(" tech10 "),"TECH10");for(const x of [null,"a","abc xyz","<script>","a".repeat(25)])assert.equal(couponCode(x),null);});
test("attribution allowlist",()=>{assert.deepEqual(attribution("?utm_source=tiktok&utm_campaign=carregadores","/"),{source:"tiktok",campaign:"carregadores"});assert.deepEqual(attribution("?utm_source=someone@example.org&utm_campaign=private","/"),{source:"other",campaign:"none"});assert.equal(attribution("","/tiktok").source,"tiktok");});
test("profile URL bounded",()=>{assert.equal(tiktokProfile("capital.tech"),"https://www.tiktok.com/@capital.tech");assert.equal(tiktokProfile("evil.com/x"),null);assert.equal(tiktokProfile(undefined),null);});
test("site origin must be HTTPS and root",()=>{assert.equal(siteOrigin("https://ct.example/"),"https://ct.example");for(const v of [undefined,"http://localhost","https://ct.example/a","https://a@ct.example","https://ct.example/?x=1"])assert.equal(siteOrigin(v),null);});
test("discount before shipping",()=>assert.equal(discountedTotal(3999,2,399,500),7700));
