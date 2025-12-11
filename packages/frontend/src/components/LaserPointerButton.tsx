interface LaserPointerButtonProps {
  isActive: boolean;
}

export function LaserPointerButton({ isActive }: LaserPointerButtonProps) {
  return (
    <div className={`laser-pointer-indicator ${isActive ? 'active' : ''}`}>
      <div className="laser-icon">🔴</div>
      <div className="laser-text">
        {isActive ? (
          <>
            <div className="laser-status">Laser Active</div>
            <div className="laser-hint">Auto-hide in 2.5s</div>
          </>
        ) : (
          <>
            <div className="laser-status">Laser Pointer</div>
            <div className="laser-hint">Shift + Click to point</div>
          </>
        )}
      </div>
    </div>
  );
}
