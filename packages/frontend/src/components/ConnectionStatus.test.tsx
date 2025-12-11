import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ConnectionStatus } from './ConnectionStatus';

describe('ConnectionStatus', () => {
  it('should render connected status', () => {
    render(<ConnectionStatus isConnected={true} peersCount={3} />);
    expect(screen.getByText('Connected')).toBeInTheDocument();
    expect(screen.getByText('Peers: 3')).toBeInTheDocument();
  });

  it('should render disconnected status', () => {
    render(<ConnectionStatus isConnected={false} peersCount={0} />);
    expect(screen.getByText('Disconnected')).toBeInTheDocument();
    expect(screen.getByText('Peers: 0')).toBeInTheDocument();
  });

  it('should apply correct CSS class when connected', () => {
    const { container } = render(<ConnectionStatus isConnected={true} peersCount={2} />);
    const indicator = container.querySelector('.status-indicator');
    expect(indicator).toHaveClass('connected');
  });

  it('should apply correct CSS class when disconnected', () => {
    const { container } = render(<ConnectionStatus isConnected={false} peersCount={0} />);
    const indicator = container.querySelector('.status-indicator');
    expect(indicator).toHaveClass('disconnected');
  });
});
