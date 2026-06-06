# Pampas Index View Frontend Source

1. 当前前端入口：
   `index-view/index.html`

2. 当前依赖的本地只读 API：
   `http://127.0.0.1:9188`

3. 后端 API 启动方式：

   `cd /d "D:\pampas\pampas backend"`

   `python scripts/recommender/serve_frontend_index_view_readonly_api_p0_15c.py --host 127.0.0.1 --port 9188`

4. 局域网访问方式：

   `cd /d "D:\pampas\pampas backend"`

   `python scripts/recommender/serve_frontend_index_view_readonly_api_p0_15c.py --host 0.0.0.0 --port 9188`

   然后其他设备访问：
   `http://<本机局域网IP>:9188/`

5. 当前性质：
   - frontend source placement
   - readonly API integration
   - mock JSON backend
   - not formal production API
   - not DB-connected frontend

补充说明：
- 当前前端仅通过 fetch 读取 P0.15C readonly API。
- 当前不是正式生产 API，也不连接 DB。
- 当前不使用赛果，不计算命中率，不输出概率字段。
- 当前不允许 `p_home` / `p_draw` / `p_away` / `probability` / `implied_probability`。
