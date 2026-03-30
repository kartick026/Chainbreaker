# K-Trigger Operational Workflow & Rules

## Development Rules

1.  **Architecture-First**: No major logic changes without updating `ktrigger_master_architecture.html` or equivalent docs.
2.  **Physics Integrity**:
    *   Use `sgp4` for all orbital propagation.
    *   Miss distance threshold for conjunctions must be configurable.
    *   Collision probability ($P_c$) must follow the Foster/Alfriend method.
3.  **Frontend Aesthetics**:
    *   **Palette**: Dark mode by default (`#0B0E14` background).
    *   **Glow**: Use additive blending for debris particles to create a "digital constellation" feel.
    *   **Performance**: Optimize Three.js rendering using `InstancedMesh` for large debris clouds.
4.  **Backend Efficiency**:
    *   Large-scale propagation MUST be multi-threaded (`joblib`).
    *   Use KD-Trees for conjunction detection; avoid $O(n^2)$ loops.
5.  **Alerting**:
    *   `CRITICAL` alerts must trigger a WebSocket push and (optionally) an external Webhook.

## Standard Operating Procedure (Workflow)

### 1. Ingestion
- `main.py` fetches TLE data from Celestrak or local `synthetic.tle`.
- Objects are validated and stored in a NumPy-ready structure.

### 2. Propagation Loop
- Every 6 hours (simulated or real), the system runs a 72-hour forecast.
- Results are cached for the frontend to "play back".

### 3. Conjunction Detection
- At every 5-minute timestep in the forecast, a KD-Tree is built.
- Pairs within 5km are flagged for $P_c$ calculation.

### 4. Cascade Simulation
- If $P_c > 10^{-3}$, the NASA Breakup Model generates fragments.
- fragments are immediately injected back into the detection loop.

### 5. Frontend Visualization
- React components subscribe to the WebSocket feed.
- Debris clouds are rendered as particle systems.
- Economic impact is updated live.

## Naming Conventions
- Backend: `snake_case` for files and functions.
- Frontend: `PascalCase` for components, `camelCase` for props.
- 3D: `x, y, z` in ECI (Earth-Centered Inertial) frame.
