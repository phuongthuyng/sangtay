import { formatPrice } from '@sangtay/shared';
import { env } from '../env';

/**
 * Gửi email qua Resend (https://resend.com — 3.000 email/tháng miễn phí).
 * Chưa có RESEND_API_KEY → in email ra console để vẫn thử được luồng quên mật khẩu khi chạy local.
 */
export interface Mail { to: string; subject: string; html: string; text: string }

export const sentMails: Mail[] = []; // dùng trong test

export async function sendMail(mail: Mail): Promise<boolean> {
  if (env.isTest) {
    sentMails.push(mail);
    return true;
  }
  if (!env.resendApiKey) {
    // log của máy chủ thật không được chứa liên kết đặt lại mật khẩu
    console.log(env.isProd ? 'Email chưa gửi: thiếu RESEND_API_KEY' : `📧 [email chưa gửi — thiếu RESEND_API_KEY] → ${mail.to}\n   ${mail.subject}\n   ${mail.text.replace(/\n/g, '\n   ')}`);
    return false;
  }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.resendApiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.mailFrom, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!r.ok) console.error('Resend lỗi', r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error('Resend lỗi', e);
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Khung email đơn giản, hiển thị tốt trên Gmail/Outlook (inline style) */
function layout(title: string, bodyHtml: string, cta?: { label: string; url: string }) {
  const button = cta
    ? `<p style="margin:28px 0"><a href="${esc(cta.url)}" style="background:#ff5a1f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block">${esc(cta.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1c1917">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table width="100%" style="max-width:520px;background:#fff;border-radius:16px;padding:32px" cellpadding="0" cellspacing="0"><tr><td>
<div style="font-size:22px;font-weight:800;color:#ff5a1f;margin-bottom:20px">Sang Tay</div>
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>
<div style="font-size:15px;line-height:1.6;color:#44403c">${bodyHtml}</div>${button}
<p style="font-size:12px;color:#a8a29e;margin-top:32px">Email tự động từ Sang Tay — chợ đồ cũ của người Việt. Vui lòng không trả lời email này.</p>
</td></tr></table></td></tr></table></body></html>`;
}

export const mailTemplates = {
  resetPassword(name: string, link: string): Omit<Mail, 'to'> {
    return {
      subject: 'Đặt lại mật khẩu Sang Tay',
      html: layout('Đặt lại mật khẩu', `<p>Chào ${esc(name)},</p><p>Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu tài khoản Sang Tay. Liên kết có hiệu lực trong <b>30 phút</b>.</p><p>Nếu không phải bạn, hãy bỏ qua email này — mật khẩu sẽ không thay đổi.</p>`, { label: 'Đặt mật khẩu mới', url: link }),
      text: `Chào ${name},\nMở liên kết sau để đặt mật khẩu mới (hiệu lực 30 phút):\n${link}\nNếu không phải bạn, hãy bỏ qua email này.`,
    };
  },
  orderEvent(p: { name: string; title: string; headline: string; detail: string; code: string; total: number; link: string }): Omit<Mail, 'to'> {
    return {
      subject: `${p.headline} · Đơn ${p.code}`,
      html: layout(p.headline, `<p>Chào ${esc(p.name)},</p><p>${esc(p.detail)}</p>
<table style="width:100%;border:1px solid #e7e5e4;border-radius:12px;padding:12px;margin-top:8px;font-size:14px">
<tr><td style="color:#78716c">Mã đơn</td><td align="right"><b>${esc(p.code)}</b></td></tr>
<tr><td style="color:#78716c">Sản phẩm</td><td align="right">${esc(p.title)}</td></tr>
<tr><td style="color:#78716c">Tổng tiền</td><td align="right"><b>${esc(formatPrice(p.total))}</b></td></tr></table>`, { label: 'Xem đơn hàng', url: p.link }),
      text: `Chào ${p.name},\n${p.detail}\nMã đơn: ${p.code}\nSản phẩm: ${p.title}\nTổng tiền: ${formatPrice(p.total)}\n${p.link}`,
    };
  },
};
