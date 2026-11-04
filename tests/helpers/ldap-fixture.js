import net from "node:net";

// Minimal LDAP v3 wire fixture, restricted to loopback and synthetic credentials.
function tlv(tag, value) {
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value);
  const length = bytes.length;
  return Buffer.concat([
    Buffer.from(length < 128 ? [tag, length] : [tag, 0x82, length >> 8, length & 255]), bytes,
  ]);
}
const sequence = (...parts) => tlv(0x30, Buffer.concat(parts));
const string = (value) => tlv(4, value);
const integer = (value) => tlv(2, Buffer.from([value]));
function read(buffer, offset = 0) {
  const tag = buffer[offset++];
  let length = buffer[offset++];
  if (length & 128) {
    const count = length & 127;
    length = 0;
    for (let i = 0; i < count; i++) length = (length << 8) | buffer[offset++];
  }
  return { tag, value: buffer.subarray(offset, offset + length), end: offset + length };
}
const response = (id, tag, code) => sequence(integer(id), tlv(tag,
  Buffer.concat([tlv(10, Buffer.from([code])), string(""), string("")])));
const attribute = (name, value) => sequence(string(name), tlv(0x31, string(value)));

export async function ldapFixture() {
  const sockets = new Set();
  const operations = [];
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => {});
    let pending = Buffer.alloc(0);
    let bound = false;
    socket.on("data", (chunk) => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= 2) {
        if (pending[0] !== 0x30 || ((pending[1] & 128) && (pending[1] & 127) > 4)) {
          socket.destroy(); return;
        }
        const headerSize = 2 + ((pending[1] & 128) ? pending[1] & 127 : 0);
        if (pending.length < headerSize) return;
        const message = read(pending);
        if (message.end > pending.length) return;
        pending = pending.subarray(message.end);
        const messageId = read(message.value);
        const id = messageId.value.readUIntBE(0, messageId.value.length);
        const operation = read(message.value, messageId.end);
        operations.push(operation.tag);
        if (operation.tag === 0x60) {
          const version = read(operation.value);
          const dn = read(operation.value, version.end);
          const password = read(operation.value, dn.end);
          bound = dn.value.toString() === "muf\\qa-ldap" && password.value.toString() === "fixture-password-only";
          socket.write(response(id, 0x61, bound ? 0 : 49));
        } else if (operation.tag === 0x63) {
          if (!bound) { socket.write(response(id, 0x65, 50)); continue; }
          const attributes = sequence(
            attribute("objectGUID", Buffer.from("112233445566778899aabbccddeeff00", "hex")),
            attribute("sAMAccountName", "qa-ldap"),
            attribute("displayName", "LDAP Fixture"),
            attribute("mail", "qa-ldap-fixture@example.test"),
          );
          socket.write(sequence(integer(id), tlv(0x64, Buffer.concat([
            string("cn=qa-ldap,dc=muf,dc=co,dc=id"), attributes,
          ]))));
          socket.write(response(id, 0x65, 0));
        } else if (operation.tag === 0x42) socket.end();
        else socket.destroy();
      }
    });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    url: `ldap://127.0.0.1:${server.address().port}`,
    operations,
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
