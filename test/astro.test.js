import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,difference,observer,horizontal,events,declination} from '../src/astro.js';
test('angle wrap',()=>{assert.equal(normalize(-1),359);assert.equal(difference(1,359),2);assert.equal(difference(359,1),-2);});
test('Cheonan Sirius, December 2026 sanity check',()=>{const loc={lat:36.8194,lon:127.1573,height:0};const obs=observer(loc);const d=new Date('2026-12-02T10:59:00Z');const h=horizontal(d,obs);assert.ok(h.alt>-20&&h.alt<-10);assert.ok(h.az>90&&h.az<110);const e=events(d,obs);assert.ok(e.rise>d);assert.ok(e.culm>d);assert.ok(e.max>35&&e.max<38);assert.ok(Number.isFinite(declination(loc,d)));});
