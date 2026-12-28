import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => {
  app = await startTestServer();
});
after(async () => {
  await app.stop();
});

test('GET /api/bookings?owner=... chỉ trả lịch của đúng chủ sở hữu kèm tên phòng', async () => {
  assert.equal((await app.book({owner: 'Nam', title: 'Lịch của Nam', date: '2099-08-01'})).status, 201);
  assert.equal((await app.book({owner: 'Lan', title: 'Lịch của Lan', date: '2099-08-02'})).status, 201);

  const namRes = await app.api('/api/bookings?owner=Nam');
  assert.equal(namRes.status, 200);
  assert.ok(namRes.body.length > 0);
  assert.ok(namRes.body.every((item) => item.owner === 'Nam'));
  assert.ok(namRes.body.some((item) => item.title === 'Lịch của Nam' && item.roomName === 'Phòng Sen'));
  assert.equal(namRes.body.some((item) => item.owner === 'Lan'), false);
});

test('đặt lặp với skipConflicts=true bỏ qua tuần trùng và chỉ tạo các tuần còn trống cùng seriesId', async () => {
  assert.equal((await app.book({date: '2099-08-18', title: 'Chặn giữa chuỗi'})).status, 201);

  const res = await app.book({
    date: '2099-08-11',
    title: 'Chuỗi bỏ qua tuần trùng',
    repeatWeekly: true,
    weeks: 3,
    skipConflicts: true,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.createdCount, 2);
  assert.ok(typeof res.body.seriesId === 'string' && res.body.seriesId.length > 0);
  assert.deepEqual(res.body.dates, ['2099-08-11', '2099-08-25']);

  const saved = (await app.listBookings()).filter((item) => item.title === 'Chuỗi bỏ qua tuần trùng');
  assert.equal(saved.length, 2);
  assert.ok(saved.every((item) => item.seriesId === res.body.seriesId));
});

test('đặt lặp với số tuần ngoài khoảng 2..12 hoặc không nguyên bị từ chối 400', async () => {
  const tooFew = await app.book({date: '2099-09-01', repeatWeekly: true, weeks: 1});
  assert.equal(tooFew.status, 400);

  const tooMany = await app.book({date: '2099-09-01', repeatWeekly: true, weeks: 13});
  assert.equal(tooMany.status, 400);

  const nonInt = await app.book({date: '2099-09-01', repeatWeekly: true, weeks: 2.5});
  assert.equal(nonInt.status, 400);
});

test('hủy chuỗi lặp với scope=following hủy từ buổi chọn trở đi và giữ nguyên buổi trước đó', async () => {
  const created = await app.book({
    date: '2099-10-01',
    title: 'Chuỗi hủy phần sau',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(created.status, 201);

  const items = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  assert.equal(items.length, 3);
  const [week1, week2, week3] = items;

  const cancelRes = await app.api(`/api/bookings/${week2.id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.status, 'cancelled');
  assert.deepEqual(cancelRes.body.cancelledIds, [week2.id, week3.id]);

  const after = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  assert.equal(after.find((item) => item.id === week1.id).status, 'booked');
  assert.equal(after.find((item) => item.id === week2.id).status, 'cancelled');
  assert.equal(after.find((item) => item.id === week3.id).status, 'cancelled');
});

test('GET /api/rooms?date=... trả khung giờ đã đặt sắp tăng dần, bỏ lịch đã hủy và cho đặt lại khung giờ đã hủy', async () => {
  const date = '2099-11-01';
  assert.equal((await app.book({roomId: 1, date, startTime: '14:00', endTime: '15:00', title: 'Buổi chiều'})).status, 201);
  assert.equal((await app.book({roomId: 1, date, startTime: '09:00', endTime: '10:00', title: 'Buổi sáng'})).status, 201);

  const beforeCancel = await app.api(`/api/rooms?date=${date}`);
  assert.equal(beforeCancel.status, 200);
  const senBefore = beforeCancel.body.find((room) => room.id === 1);
  assert.deepEqual(senBefore.bookedSlots, [
    {startTime: '09:00', endTime: '10:00'},
    {startTime: '14:00', endTime: '15:00'},
  ]);

  const morning = (await app.listBookings()).find((item) => item.date === date && item.title === 'Buổi sáng');
  assert.equal((await app.api(`/api/bookings/${morning.id}/cancel`, 'PATCH', {scope: 'single'})).status, 200);

  const afterCancel = await app.api(`/api/rooms?date=${date}`);
  const senAfter = afterCancel.body.find((room) => room.id === 1);
  assert.deepEqual(senAfter.bookedSlots, [{startTime: '14:00', endTime: '15:00'}]);

  const rebook = await app.book({roomId: 1, date, startTime: '09:00', endTime: '10:00', title: 'Đặt lại khung đã hủy'});
  assert.equal(rebook.status, 201);
});
