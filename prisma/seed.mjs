// Runs on every container start. Safe to repeat: it only fills tables that are still empty.
import { PrismaClient } from '@prisma/client';
import { hashPassword } from './password.mjs';

const db = new PrismaClient();

const companies = { CCI: [6, 4, 2, 1, 5, 3], ZARLA: [8, 6, 1, 2, 3, 4, 5, 7], YTCI: [6, 2, 3, 4, 1, 5] };
const csuites = [
  ['DAW YU MON', 'CHRO'], ['U AUNG THAWDAR', 'CEO'], ['U THAN NAING OO', 'COO'], ['U WAI PHYO LIN', 'CTO'],
  ['U NYEIN HLAING', 'CEngO'], ['DAW NU HLA THANDA', 'CFO'], ['DAW SAH SOH', 'COO'], ['U THAN TUN', 'COO'],
  ['U WAI YAN LIN', 'DCTO'], ['DAW KYU KYU LWIN', 'DCFO'], ['DAW KAY THWE ZAW', 'DCHRO'],
];
const criteria = [
  ['Relevance to Performance Title', 5], ['Presentation Quality', 5], ['Costume', 5], ['Team Unity', 10], ['Completed Within 10 Minutes', 5],
];
const prizes = [['First Prize', 'company', 1], ['Second Prize', 'company', 2], ['Third Prize', 'company', 3], ['Grand Prize', 'grand', 1]];

async function main() {
  if ((await db.user.count({ where: { role: 'admin' } })) === 0) {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!email || password.length < 8) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env for the first start.');
    await db.user.create({ data: { role: 'admin', name: 'Administrator', email, passwordHash: hashPassword(password), activatedAt: new Date() } });
    console.log(`Created admin account ${email}`);
  }
  if ((await db.criterion.count()) === 0) {
    await db.criterion.createMany({ data: criteria.map(([name, maxScore], i) => ({ name, maxScore, sortOrder: i + 1 })) });
  }
  if ((await db.prize.count()) === 0) {
    await db.prize.createMany({ data: prizes.map(([name, scope, rank]) => ({ name, scope, rank })) });
  }
  if ((await db.company.count()) === 0 && (await db.performer.count()) === 0) {
    let order = 0, cOrder = 0;
    for (const [name, nums] of Object.entries(companies)) {
      const company = await db.company.create({ data: { name, sortOrder: ++cOrder } });
      for (const n of nums) {
        const code = `${name}-${n}`;
        await db.performer.create({
          data: { groupCode: code, groupName: code, companyId: company.id, sortOrder: ++order, user: { create: { role: 'performer', name: code, sortOrder: order } } },
        });
      }
    }
    if ((await db.user.count({ where: { role: 'csuite' } })) === 0) {
      await db.user.createMany({ data: csuites.map(([name, title], i) => ({ role: 'csuite', name, title, sortOrder: i + 1 })) });
    }
    console.log('Loaded starting data from the retreat workbook (companies, groups, C-Suites).');
  }
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e.message || e); await db.$disconnect(); process.exit(1); });
