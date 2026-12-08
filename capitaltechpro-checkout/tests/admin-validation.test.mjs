import test from "node:test";
import assert from "node:assert/strict";
import {parseProduct,allowedAdmin,sameOrigin} from "../lib/admin-validation.ts";
const p={id:"charger",title:"Carregador",description:"Teste",priceCents:3999,costCents:2000,stock:6,active:false,revision:null};
test("valid admin product",()=>assert.deepEqual(parseProduct(p),p));
test("reject malformed product and non-integer prices",()=>{for(const change of [{id:"../x"},{title:" "},{priceCents:39.99},{costCents:-1},{stock:-1},{stock:"6"},{active:"true"},{revision:-1},{description:"x".repeat(2001)}])assert.equal(parseProduct({...p,...change}),null);});
test("only explicit UUIDs allowed",()=>{const id="d9428888-122b-4c26-8fa2-5cfaa551e222";assert.equal(allowedAdmin(id,id),true);assert.equal(allowedAdmin(id,undefined),false);assert.equal(allowedAdmin(id,id+"x"),false);assert.equal(allowedAdmin("admin","admin"),false);});
test("origin requires exact configured HTTPS",()=>{assert.equal(sameOrigin("https://ct.example","https://ct.example/"),true);for(const origin of [null,"null","https://ct.example.evil","http://ct.example","https://other.example"])assert.equal(sameOrigin(origin,"https://ct.example"),false);assert.equal(sameOrigin("http://localhost","http://localhost"),false);});
