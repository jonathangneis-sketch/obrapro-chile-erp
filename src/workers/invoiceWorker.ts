import express from 'express';
import bodyParser from 'body-parser';
import { processInvoiceTask } from './invoiceProcessor';

const app = express();
app.use(bodyParser.json({ limit: '1mb' }));

app.post('/', async (req, res) => {
  try {
    const encoded = req.body;
    const raw = typeof encoded === 'string' ? Buffer.from(encoded, 'base64').toString('utf8') : JSON.stringify(encoded);
    const payload = JSON.parse(raw);

    const { tenantId, invoiceId } = payload;
    if (!tenantId || !invoiceId) return res.status(400).send('Missing tenant or invoiceId');

    const result = await processInvoiceTask(payload);

    if (result.ok) {
      return res.status(200).send('Processed');
    } else {
      return res.status(200).send('Permanent error - ack');
    }
  } catch (err: any) {
    console.error('Worker error', err);
    res.status(500).send('Worker error');
  }
});

export const handler = app;
