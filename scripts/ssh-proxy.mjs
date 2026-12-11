#!/usr/bin/env node
// SSH ProxyCommand 助手：向 HTTP 代理发 CONNECT，再把 stdin/stdout 双向接到 TCP。
// 由 ssh 调用：node ssh-proxy.mjs <host> <port>
// 代理地址从环境变量 DEPLOY_SSH_PROXY（host:port）读取。
// stdout 只走 TCP 数据，日志一律写 stderr。
import net from 'node:net';

function fail(message) {
  console.error(`✗ ssh-proxy: ${message}`);
  process.exit(1);
}

const [, , targetHost, targetPortRaw] = process.argv;
const targetPort = Number(targetPortRaw);
if (!targetHost || !Number.isInteger(targetPort) || targetPort <= 0 || targetPort > 65535) {
  fail('缺少目标 host/port（应由 ssh 通过 %h %p 传入）');
}

const proxy = (process.env.DEPLOY_SSH_PROXY || '').trim();
if (!proxy) fail('未设置 DEPLOY_SSH_PROXY');

let proxyHost = '';
let proxyPort = 0;
if (proxy.startsWith('[')) {
  const end = proxy.indexOf(']');
  if (end !== -1) {
    proxyHost = proxy.slice(1, end);
    proxyPort = Number(proxy.slice(end + 2));
  }
} else {
  const colon = proxy.lastIndexOf(':');
  if (colon !== -1) {
    proxyHost = proxy.slice(0, colon);
    proxyPort = Number(proxy.slice(colon + 1));
  }
}
if (!proxyHost || !Number.isInteger(proxyPort) || proxyPort <= 0 || proxyPort > 65535) {
  fail(`无法解析代理地址：${proxy}`);
}

const socket = net.connect({ host: proxyHost, port: proxyPort });
let buffer = Buffer.alloc(0);
let established = false;

const onData = (chunk) => {
  if (established) {
    process.stdout.write(chunk);
    return;
  }
  buffer = Buffer.concat([buffer, chunk]);
  const boundary = buffer.indexOf('\r\n\r\n');
  if (boundary === -1) {
    if (buffer.length > 64 * 1024) fail('代理响应头过长');
    return;
  }
  const head = buffer.subarray(0, boundary).toString('latin1');
  const rest = buffer.subarray(boundary + 4);
  const statusLine = (head.split('\r\n')[0] || '').trim();
  const match = /^HTTP\/\d(?:\.\d)?\s+(\d{3})/.exec(statusLine);
  if (!match || match[1] !== '200') {
    fail(`代理拒绝 CONNECT（${statusLine || '无响应'}）`);
  }

  established = true;
  socket.removeListener('data', onData);
  if (rest.length) process.stdout.write(rest);

  process.stdin.on('error', () => {
    /* ssh 关闭时忽略 */
  });
  process.stdin.pipe(socket);
  socket.pipe(process.stdout, { end: false });
};

socket.on('data', onData);

socket.on('connect', () => {
  const authority = `${targetHost}:${targetPort}`;
  socket.write(
    `CONNECT ${authority} HTTP/1.1\r\nHost: ${authority}\r\nProxy-Connection: keep-alive\r\n\r\n`,
  );
});

socket.on('error', (err) => {
  if (!established) {
    fail(`连接代理 ${proxyHost}:${proxyPort} 失败：${err.message}`);
  } else {
    console.error(`✗ ssh-proxy: ${err.message}`);
    process.exit(1);
  }
});

socket.on('close', () => {
  process.exit(0);
});

process.stdout.on('error', () => {
  /* 下游关闭，退出即可 */
});
