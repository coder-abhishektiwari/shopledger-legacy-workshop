'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

function lines() {
  return [
    { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 1000, qty: 1 },
    { id: 2, sku: 'TEA-1', name: 'Tea', hsn: '0902', price: 1000, qty: 1 }
  ];
}

function order(items, coupon, billedTotals) {
  return Object.assign({
    id: 1,
    date: '29/11/2026',
    status: 'completed',
    paymentMode: 'cash',
    customer: 'In-memory customer',
    items: items,
    coupon: coupon || ''
  }, billedTotals || {});
}

test('invoice and billed order use the same HSN GST rates and totals', function () {
  const items = lines();
  const billed = pricing.computeTotals(items, '');
  const invoiceFigures = invoice.computeInvoiceFigures(order(items, ''));

  assert.deepEqual(
    { subtotal: invoiceFigures.subtotal, discount: invoiceFigures.discount, tax: invoiceFigures.tax, cgst: invoiceFigures.cgst, sgst: invoiceFigures.sgst, total: invoiceFigures.total },
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, cgst: billed.cgst, sgst: billed.sgst, total: billed.total }
  );
  assert.deepEqual(invoiceFigures.rows.map(function (row) { return row.gstPercent; }), [5, 18]);
  assert.deepEqual(invoiceFigures.rows.map(function (row) { return row.lineTax; }), [50, 180]);
});

test('invoice and billed order use the same capped coupon discount before calculating GST', function () {
  const items = lines();
  const billed = pricing.computeTotals(items, 'SAVE10');
  const invoiceFigures = invoice.computeInvoiceFigures(order(items, 'SAVE10'));

  assert.deepEqual(
    { subtotal: invoiceFigures.subtotal, discount: invoiceFigures.discount, tax: invoiceFigures.tax, cgst: invoiceFigures.cgst, sgst: invoiceFigures.sgst, total: invoiceFigures.total },
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, cgst: billed.cgst, sgst: billed.sgst, total: billed.total }
  );
  assert.deepEqual(
    { subtotal: invoiceFigures.subtotal, discount: invoiceFigures.discount, tax: invoiceFigures.tax, cgst: invoiceFigures.cgst, sgst: invoiceFigures.sgst, total: invoiceFigures.total },
    { subtotal: 2000, discount: 150, tax: 212.75, cgst: 106.38, sgst: 106.37, total: 2062.75 }
  );
});

test('invoice does not show a reconciliation warning when its total matches the billed order', function () {
  const items = lines();
  const billed = pricing.computeTotals(items, 'SAVE10');
  const html = invoice.render(order(items, 'SAVE10', { total: billed.total }));

  assert.match(html, /Invoice Total<\/td><td class="r">₹2062\.75/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
