import React, { forwardRef, useMemo } from 'react';
import { List } from 'react-window';
import { Link } from 'react-router-dom';

// Individual item component for virtualization
const ItemRow = ({ index, style, data }) => {
  const item = data[index];
  
  return (
    <div style={style} className="virtualized-item-wrapper">
      <div className="item virtualized-item">
        <Link 
          to={`/items/${item.id}`} 
          className="item-link"
          aria-describedby={`item-${item.id}-desc`}
        >
          <span className="item-name">{item.name}</span>
          {item.description && (
            <span 
              id={`item-${item.id}-desc`} 
              className="item-description"
            >
              {item.description}
            </span>
          )}
        </Link>
      </div>
    </div>
  );
};

// Custom List component with forwarded ref for proper scrolling
const VirtualizedList = forwardRef((props, ref) => (
  <List ref={ref} {...props} />
));

VirtualizedList.displayName = 'VirtualizedList';

function VirtualizedItemsList({ 
  items, 
  height = 400, 
  itemHeight = 80,
  className = '',
  onScroll 
}) {
  // Memoize the list configuration to prevent unnecessary re-renders
  const listConfig = useMemo(() => ({
    height,
    itemCount: items.length,
    itemSize: itemHeight,
    itemData: items,
    className: `virtualized-list ${className}`,
    onScroll
  }), [items, height, itemHeight, className, onScroll]);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="virtualized-container">
      <VirtualizedList {...listConfig}>
        {ItemRow}
      </VirtualizedList>
    </div>
  );
}

export default VirtualizedItemsList;