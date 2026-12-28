"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function TokenLookup() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState("");

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = token.trim();
    if (!/^[a-f0-9]{24}$/.test(value)) {
      setError("请输入 24 位小写字母与数字组成的查件码。");
      return;
    }
    setError("");
    router.push(`/track/${value}`);
  }

  return (
    <form className="hero-panel" onSubmit={onSubmit} data-testid="token-lookup-form">
      <h2>顾客查件</h2>
      <p className="small">输入取件联上的查件码，查看当前进度与公开回复。</p>
      <div className="field">
        <label htmlFor="tracking-token">查件码</label>
        <input
          id="tracking-token"
          name="token"
          autoComplete="off"
          spellCheck={false}
          value={token}
          onChange={(event) => setToken(event.target.value)}
          data-testid="token-input"
        />
        <span className="hint">取件联上的 24 位小写字母与数字。</span>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <button className="button accent" type="submit" data-testid="token-submit">查看进度</button>
    </form>
  );
}
